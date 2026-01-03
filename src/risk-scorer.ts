import type { Patient, RiskScores } from './types.js';

function parseBloodPressure(bp: string | null | undefined): {
  systolic: number | null;
  diastolic: number | null;
  isValid: boolean;
} {
  if (!bp || typeof bp !== 'string') {
    return { systolic: null, diastolic: null, isValid: false };
  }

  const trimmed = bp.trim();
  if (trimmed === '' || trimmed === 'N/A' || trimmed === 'null') {
    return { systolic: null, diastolic: null, isValid: false };
  }

  const parts = trimmed.split('/');
  if (parts.length !== 2) {
    return { systolic: null, diastolic: null, isValid: false };
  }

  const systolicStr = parts[0].trim();
  const diastolicStr = parts[1].trim();

  if (systolicStr === '' || diastolicStr === '') {
    return { systolic: null, diastolic: null, isValid: false };
  }

  const systolic = parseFloat(systolicStr);
  const diastolic = parseFloat(diastolicStr);

  if (
    isNaN(systolic) ||
    isNaN(diastolic) ||
    systolic <= 0 ||
    diastolic <= 0
  ) {
    return { systolic: null, diastolic: null, isValid: false };
  }

  return { systolic, diastolic, isValid: true };
}

export function calculateBloodPressureRisk(
  bloodPressure: string | null | undefined
): number {
  const { systolic, diastolic, isValid } = parseBloodPressure(bloodPressure);

  if (!isValid || systolic === null || diastolic === null) {
    return 0;
  }

  if (systolic >= 140 || diastolic >= 90) {
    return 4;
  }

  if ((systolic >= 130 && systolic <= 139) || (diastolic >= 80 && diastolic <= 89)) {
    return 3;
  }

  if (systolic >= 120 && systolic <= 129 && diastolic < 80) {
    return 2;
  }

  if (systolic < 120 && diastolic < 80) {
    return 1;
  }

  return 0;
}

export function calculateTemperatureRisk(
  temperature: number | string | null | undefined
): number {
  if (temperature === null || temperature === undefined) {
    return 0;
  }

  let tempValue: number;

  if (typeof temperature === 'string') {
    const trimmed = temperature.trim();
    if (
      trimmed === '' ||
      trimmed === 'N/A' ||
      trimmed === 'null' ||
      trimmed.toUpperCase().includes('ERROR') ||
      trimmed.toUpperCase().includes('INVALID')
    ) {
      return 0;
    }

    tempValue = parseFloat(trimmed);
    if (isNaN(tempValue) || tempValue <= 0 || tempValue > 120) {
      return 0;
    }
  } else {
    tempValue = temperature;
  }

  if (tempValue <= 99.5) {
    return 0;
  } else if (tempValue >= 99.6 && tempValue <= 100.9) {
    return 1;
  } else {
    return 2;
  }
}

export function calculateAgeRisk(age: number | string | null | undefined): number {
  if (age === null || age === undefined) {
    return 0;
  }

  let ageValue: number;

  if (typeof age === 'string') {
    const trimmed = age.trim();
    if (
      trimmed === '' ||
      trimmed === 'N/A' ||
      trimmed === 'null' ||
      trimmed.toUpperCase().includes('UNKNOWN')
    ) {
      return 0;
    }

    ageValue = parseFloat(trimmed);
    if (isNaN(ageValue) || ageValue < 0 || ageValue > 150) {
      return 0;
    }
  } else {
    ageValue = age;
  }

  if (ageValue < 40) {
    return 1;
  } else if (ageValue >= 40 && ageValue <= 65) {
    return 1;
  } else {
    return 2;
  }
}

export function calculateTotalRiskScore(patient: Patient): RiskScores {
  const bpRisk = calculateBloodPressureRisk(patient.blood_pressure);
  const tempRisk = calculateTemperatureRisk(patient.temperature);
  const ageRisk = calculateAgeRisk(patient.age);

  return {
    bloodPressure: bpRisk,
    temperature: tempRisk,
    age: ageRisk,
    total: bpRisk + tempRisk + ageRisk,
  };
}

function isValidTemperature(temp: number | string | null | undefined): boolean {
  if (temp === null || temp === undefined) {
    return false;
  }

  if (typeof temp === 'string') {
    const trimmed = temp.trim();
    if (
      trimmed === '' ||
      trimmed === 'N/A' ||
      trimmed === 'null' ||
      trimmed.toUpperCase().includes('ERROR') ||
      trimmed.toUpperCase().includes('INVALID')
    ) {
      return false;
    }

    const tempValue = parseFloat(trimmed);
    return !isNaN(tempValue) && tempValue > 0 && tempValue <= 120;
  }

  return typeof temp === 'number' && temp > 0 && temp <= 120;
}

function isValidAge(age: number | string | null | undefined): boolean {
  if (age === null || age === undefined) {
    return false;
  }

  if (typeof age === 'string') {
    const trimmed = age.trim();
    if (
      trimmed === '' ||
      trimmed === 'N/A' ||
      trimmed === 'null' ||
      trimmed.toUpperCase().includes('UNKNOWN')
    ) {
      return false;
    }

    const ageValue = parseFloat(trimmed);
    return !isNaN(ageValue) && ageValue >= 0 && ageValue <= 150;
  }

  return typeof age === 'number' && age >= 0 && age <= 150;
}

export function hasDataQualityIssues(patient: Patient): boolean {
  const bpParsed = parseBloodPressure(patient.blood_pressure);
  if (!bpParsed.isValid) {
    return true;
  }

  if (!isValidTemperature(patient.temperature)) {
    return true;
  }

  if (!isValidAge(patient.age)) {
    return true;
  }

  return false;
}

export function hasFever(patient: Patient): boolean {
  if (!isValidTemperature(patient.temperature)) {
    return false;
  }

  let tempValue: number;
  if (typeof patient.temperature === 'string') {
    tempValue = parseFloat(patient.temperature.trim());
  } else {
    tempValue = patient.temperature;
  }

  return tempValue >= 99.6;
}

