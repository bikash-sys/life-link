import { BloodComponent } from '../types';

export const BLOOD_GROUP_THRESHOLDS: Record<string, number> = {
  'A+': 60,
  'A-': 50,
  'B+': 60,
  'B-': 45,
  'AB+': 40,
  'AB-': 30,
  'O+': 80,
  'O-': 60,
};

export const STANDARD_BLOOD_COMPONENTS: BloodComponent[] = [
  {
    id: 'bc-001',
    code: 'PRBC',
    name: 'Packed Red Blood Cells',
    defaultShelfLifeDays: 42,
    storageTempCelsius: '2°C to 6°C',
    description: 'Centrifuged red blood cells for acute blood loss and surgical support',
  },
  {
    id: 'bc-002',
    code: 'WB',
    name: 'Whole Blood',
    defaultShelfLifeDays: 35,
    storageTempCelsius: '2°C to 6°C',
    description: 'Unseparated whole blood unit for trauma resuscitation',
  },
  {
    id: 'bc-003',
    code: 'PLT',
    name: 'Platelet Concentrate',
    defaultShelfLifeDays: 5,
    storageTempCelsius: '20°C to 24°C',
    description: 'Requires continuous gentle agitation; vital for thrombocytopenia',
  },
  {
    id: 'bc-004',
    code: 'FFP',
    name: 'Fresh Frozen Plasma',
    defaultShelfLifeDays: 365,
    storageTempCelsius: '-18°C or colder',
    description: 'Clotting factor replacement for coagulopathy and liver disease',
  },
  {
    id: 'bc-005',
    code: 'CRYO',
    name: 'Cryoprecipitate',
    defaultShelfLifeDays: 365,
    storageTempCelsius: '-18°C or colder',
    description: 'Concentrated fibrinogen and Factor VIII for massive hemorrhage',
  },
];
