import { fetchAllPatients, submitAssessment } from './api-client.js';
import {
  analyzeAllPatients,
  extractDataQualityIssues,
  extractFeverPatients,
  extractHighRiskPatients,
} from './analyzer.js';

async function main() {
  try {
    console.log('=== Healthcare Risk Assessment System ===\n');

    const patients = await fetchAllPatients();

    if (patients.length === 0) {
      console.error('No patients found. Exiting.');
      process.exit(1);
    }

    console.log('\nAnalyzing patient data...');
    const analyses = analyzeAllPatients(patients);

    const highRiskPatients = extractHighRiskPatients(analyses);
    const feverPatients = extractFeverPatients(analyses);
    const dataQualityIssues = extractDataQualityIssues(analyses);

    console.log(`\nAnalysis Results:`);
    console.log(`  High-risk patients (score ≥ 4): ${highRiskPatients.length}`);
    console.log(`  Fever patients (≥ 99.6°F): ${feverPatients.length}`);
    console.log(`  Data quality issues: ${dataQualityIssues.length}`);

    const submissionPayload = {
      high_risk_patients: highRiskPatients,
      fever_patients: feverPatients,
      data_quality_issues: dataQualityIssues,
    };

    console.log('\nSubmitting assessment...');
    const result = await submitAssessment(submissionPayload);

    console.log('\n=== Submission Results ===');
    console.log(`Status: ${result.results.status}`);
    console.log(`Score: ${result.results.score.toFixed(2)} (${result.results.percentage}%)`);
    console.log(`Attempt: ${result.results.attempt_number}`);
    console.log(`Remaining attempts: ${result.results.remaining_attempts}`);

    console.log('\nBreakdown:');
    console.log(
      `  High Risk: ${result.results.breakdown.high_risk.matches}/${result.results.breakdown.high_risk.correct} correct (${result.results.breakdown.high_risk.score}/${result.results.breakdown.high_risk.max} points)`
    );
    console.log(
      `  Fever: ${result.results.breakdown.fever.matches}/${result.results.breakdown.fever.correct} correct (${result.results.breakdown.fever.score}/${result.results.breakdown.fever.max} points)`
    );
    console.log(
      `  Data Quality: ${result.results.breakdown.data_quality.matches}/${result.results.breakdown.data_quality.correct} correct (${result.results.breakdown.data_quality.score}/${result.results.breakdown.data_quality.max} points)`
    );

    if (result.results.feedback.strengths.length > 0) {
      console.log('\nStrengths:');
      result.results.feedback.strengths.forEach(strength =>
        console.log(`  ${strength}`)
      );
    }

    if (result.results.feedback.issues.length > 0) {
      console.log('\nIssues:');
      result.results.feedback.issues.forEach(issue => console.log(`  ${issue}`));
    }

    if (result.results.can_resubmit) {
      console.log('\n✓ You can resubmit to improve your score.');
    } else {
      console.log('\n⚠ All submission attempts have been used.');
      console.log('   This is your final score.');
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    
    if (errorMessage.includes('Maximum attempts reached') || 
        errorMessage.includes('attempts_used') ||
        errorMessage.includes('All 3 assessment attempts')) {
      console.error('\n⚠ Assessment Status: All 3 submission attempts have been used.');
      console.error('   This is expected if you have already submitted 3 times.');
      console.error('   Each API key has a limit of 3 submission attempts.');
      console.error('\n   Your previous submissions are saved and this is your final result.');
      console.error('   To test again, you would need a new API key.');
    } else if (errorMessage.includes('status 400')) {
      console.error('\n❌ Submission failed: Bad request (400)');
      console.error('   Error:', errorMessage);
      console.error('   Please check your submission payload format.');
    } else if (errorMessage.includes('status 401') || errorMessage.includes('status 403')) {
      console.error('\n❌ Submission failed: Authentication error');
      console.error('   Please check your API key.');
    } else {
      console.error('\n❌ Error:', errorMessage);
    }
    process.exit(1);
  }
}

main();

