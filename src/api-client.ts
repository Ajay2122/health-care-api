import 'dotenv/config';
import fetch, { type Response } from 'node-fetch';
import type { ApiResponse } from './types.js';

const BASE_URL = process.env.API_BASE_URL || 'https://assessment.ksensetech.com/api';
const API_KEY = process.env.API_KEY || '';

if (!API_KEY) {
  throw new Error(
    'API_KEY environment variable is required. Please set it in your .env file or environment.'
  );
}

const MAX_RETRIES = 5;
const INITIAL_RETRY_DELAY = 1000;
const MAX_RETRY_DELAY = 10000;

interface RetryOptions {
  maxRetries?: number;
  retryDelay?: number;
}

interface FetchOptions {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
}

async function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function calculateBackoffDelay(attempt: number): number {
  const exponentialDelay = INITIAL_RETRY_DELAY * Math.pow(2, attempt);
  const jitter = Math.random() * 1000;
  return Math.min(exponentialDelay + jitter, MAX_RETRY_DELAY);
}

async function fetchWithRetry(
  url: string,
  options: FetchOptions = {},
  retryOptions: RetryOptions = {}
): Promise<Response> {
  const maxRetries = retryOptions.maxRetries ?? MAX_RETRIES;
  const lastError: Error[] = [];

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetch(url, {
        method: options.method,
        headers: {
          'x-api-key': API_KEY,
          'Content-Type': 'application/json',
          ...options.headers,
        },
        body: options.body,
      });

      if (response.status === 429) {
        const retryAfter = response.headers.get('Retry-After');
        const delay = retryAfter
          ? parseInt(retryAfter, 10) * 1000
          : calculateBackoffDelay(attempt);

        if (attempt < maxRetries) {
          await sleep(delay);
          continue;
        }
      }

      if (response.status >= 500 && response.status < 600) {
        if (attempt < maxRetries) {
          await sleep(calculateBackoffDelay(attempt));
          continue;
        }
      }

      if (response.status >= 400 && response.status < 500) {
        let errorText: string;
        try {
          errorText = await response.text();
        } catch {
          errorText = `HTTP ${response.status} error`;
        }
        
        let errorMessage = errorText;
        
        try {
          const errorData = JSON.parse(errorText);
          if (errorData.error) {
            errorMessage = errorData.error;
          } else if (errorData.message) {
            errorMessage = errorData.message;
          } else if (typeof errorData === 'string') {
            errorMessage = errorData;
          }
        } catch {
          if (errorText && errorText.length < 500) {
            errorMessage = errorText;
          } else {
            errorMessage = `API request failed with status ${response.status}`;
          }
        }
        
        const clientError = new Error(errorMessage);
        (clientError as any).isClientError = true;
        (clientError as any).statusCode = response.status;
        throw clientError;
      }

      if (response.ok) {
        return response;
      }

      const errorText = await response.text();
      throw new Error(
        `API request failed with status ${response.status}: ${errorText}`
      );
    } catch (error) {
      const err = error as Error & { isClientError?: boolean; statusCode?: number };
      lastError.push(err);

      if (err.isClientError || err.statusCode) {
        throw err;
      }

      const isNetworkError = !err.message.includes('status');
      const isServerError = err.message.includes('status 5');
      
      if (attempt < maxRetries && (isNetworkError || isServerError)) {
        await sleep(calculateBackoffDelay(attempt));
      } else {
        throw err;
      }
    }
  }

  throw new Error(
    `Failed after ${maxRetries + 1} attempts. Last error: ${lastError[lastError.length - 1]?.message}`
  );
}

function normalizeApiResponse(data: unknown): ApiResponse {
  if (!data || typeof data !== 'object') {
    throw new Error('API response is not an object');
  }

  if ('data' in data && Array.isArray((data as { data: unknown }).data)) {
    return data as ApiResponse;
  }

  if ('patients' in data && Array.isArray((data as { patients: unknown }).patients)) {
    const altResponse = data as import('./types.js').AlternativeApiResponse;
    const totalPages = Math.ceil(altResponse.total_records / altResponse.per_page);
    
    return {
      data: altResponse.patients,
      pagination: {
        page: altResponse.current_page,
        limit: altResponse.per_page,
        total: altResponse.total_records,
        totalPages: totalPages,
        hasNext: altResponse.current_page < totalPages,
        hasPrevious: altResponse.current_page > 1,
      },
      metadata: {
        timestamp: new Date().toISOString(),
        version: 'v1.0',
        requestId: `alt-${Date.now()}`,
      },
    };
  }

  const responseKeys = Object.keys(data);
  const responseSample = JSON.stringify(data, null, 2).substring(0, 500);
  
  console.error('Unexpected API response structure:');
  console.error('Response keys:', responseKeys);
  console.error('Response sample:', responseSample);
  
  throw new Error(
    `Invalid API response format: expected 'data' or 'patients' array. Got keys: ${responseKeys.join(', ')}`
  );
}

export async function fetchPatients(
  page: number = 1,
  limit: number = 20
): Promise<ApiResponse> {
  const url = new URL(`${BASE_URL}/patients`);
  url.searchParams.set('page', page.toString());
  url.searchParams.set('limit', limit.toString());

  const response = await fetchWithRetry(url.toString());
  
  let data: unknown;
  try {
    data = (await response.json()) as unknown;
  } catch (parseError) {
    const responseText = await response.text();
    throw new Error(
      `Failed to parse API response as JSON. Status: ${response.status}. Response: ${responseText.substring(0, 200)}`
    );
  }

  return normalizeApiResponse(data);
}

export async function fetchAllPatients(): Promise<import('./types.js').Patient[]> {
  const allPatients: import('./types.js').Patient[] = [];
  let page = 1;
  let totalPages = 1;

  console.log('Fetching patients from API...');

  do {
    try {
      const response = await fetchPatients(page, 20);
      allPatients.push(...response.data);

      totalPages = response.pagination.totalPages;
      console.log(
        `Page ${page}/${totalPages}: ${response.data.length} patients`
      );

      page++;

      if (page <= totalPages) {
        await sleep(200);
      }
    } catch (error) {
      console.error(`Failed to fetch page ${page}:`, error);
      throw error;
    }
  } while (page <= totalPages);

  console.log(`\nTotal patients fetched: ${allPatients.length}`);
  return allPatients;
}

/**
 * Submit assessment results to the API
 * POST /api/submit-assessment
 * 
 * @param payload - Submission payload containing:
 *   - high_risk_patients: Array of patient IDs with total risk score ≥ 4
 *   - fever_patients: Array of patient IDs with temperature ≥ 99.6°F
 *   - data_quality_issues: Array of patient IDs with invalid/missing data
 * @returns Submission response with score and feedback
 */
export async function submitAssessment(
  payload: import('./types.js').SubmissionPayload
): Promise<import('./types.js').SubmissionResponse> {
  const url = `${BASE_URL}/submit-assessment`;

  try {
    const response = await fetchWithRetry(url, {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorText = await response.text();
      let errorMessage = errorText;
      
      try {
        const errorData = JSON.parse(errorText);
        errorMessage = errorData.error || errorData.message || errorText;
      } catch {
      }
      
      throw new Error(errorMessage);
    }

    const data = (await response.json()) as unknown;
    
    if (!data || typeof data !== 'object' || !('success' in data)) {
      throw new Error('Invalid response format from submission API');
    }
    
    return data as import('./types.js').SubmissionResponse;
  } catch (error) {
    const err = error as Error;
    if (err.message.includes('attempts') || err.message.includes('Maximum')) {
      throw err;
    }
    throw new Error(`Failed to submit assessment: ${err.message}`);
  }
}

