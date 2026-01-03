# Healthcare Risk Assessment System

A robust patient risk scoring system that integrates with the DemoMed Healthcare API to analyze patient data and calculate risk scores based on blood pressure, temperature, and age.

## Features

- **Robust API Integration**: Handles rate limiting, retries on failures, and pagination
- **Comprehensive Risk Scoring**: Calculates risk scores for blood pressure, temperature, and age
- **Data Quality Validation**: Identifies patients with invalid or missing data
- **Error Handling**: Exponential backoff retry logic for transient failures
- **Type Safety**: Full TypeScript implementation with proper type definitions

## Risk Scoring Rules

### Blood Pressure Risk
- **Normal** (<120/<80): 1 point
- **Elevated** (120-129/<80): 2 points
- **Stage 1** (130-139 OR 80-89): 3 points
- **Stage 2** (≥140 OR ≥90): 4 points
- **Invalid/Missing**: 0 points

### Temperature Risk
- **Normal** (≤99.5°F): 0 points
- **Low Fever** (99.6-100.9°F): 1 point
- **High Fever** (≥101°F): 2 points
- **Invalid/Missing**: 0 points

### Age Risk
- **Under 40**: 1 point
- **40-65**: 1 point
- **Over 65**: 2 points
- **Invalid/Missing**: 0 points

**Total Risk Score** = BP Score + Temp Score + Age Score

## Installation

```bash
npm install
```

## Configuration

Create a `.env` file in the root directory with your API credentials:

```bash
cp .env.example .env
```

Then edit `.env` and add your API key:

```
API_BASE_URL=https://assessment.ksensetech.com/api
API_KEY=your-api-key-here
```

**Note:** The `.env` file is gitignored and will not be committed to the repository.

## Usage

Build and run the application:

```bash
npm run build
npm start
```

Or run directly:

```bash
npm run dev
```

## Project Structure

```
├── src/
│   ├── index.ts          # Main entry point
│   ├── api-client.ts     # API integration with retry logic
│   ├── risk-scorer.ts    # Risk calculation functions
│   ├── analyzer.ts       # Patient analysis and categorization
│   └── types.ts          # TypeScript type definitions
├── dist/                 # Compiled JavaScript (generated)
├── package.json
├── tsconfig.json
└── README.md
```

## Output Categories

The system identifies three categories of patients:

1. **High-Risk Patients**: Total risk score ≥ 4
2. **Fever Patients**: Temperature ≥ 99.6°F
3. **Data Quality Issues**: Patients with invalid/missing blood pressure, temperature, or age data

## API Configuration

The API key and base URL are configured via environment variables (see Configuration section above). The system automatically handles:
- Rate limiting (429 errors) with exponential backoff
- Server errors (500/503) with retry logic
- Pagination across all available pages
- Inconsistent API response formats

## Requirements

- Node.js 18+ 
- npm or yarn

## Development

```bash
# Install dependencies
npm install

# Build TypeScript
npm run build

# Run the application
npm start

# Development mode (build + run)
npm run dev
```

## Error Handling

The system includes comprehensive error handling:
- Automatic retry with exponential backoff for transient failures
- Graceful handling of API rate limits
- Clear error messages for common issues
- Proper handling of API attempt limits

## License

ISC

