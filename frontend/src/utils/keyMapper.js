// Utility to map frontend camelCase to backend snake_case for health data
export const mapHealthDataKeys = (data) => {
  const camelToSnake = (str) => str.replace(/([A-Z])/g, '_$1').toLowerCase();

  const specialMappings = {
    'bloodSugar': 'blood_sugar',
    'heartRate': 'heart_rate', 
    'sleepHours': 'sleep_hours',
    'waterIntake': 'water_intake',
    'stressLevel': 'stress_level'
  };

  const result = {};
  for (const key in data) {
    if (data[key] !== undefined && data[key] !== null && data[key] !== '') {
      const snakeKey = specialMappings[key] || camelToSnake(key);
      result[snakeKey] = data[key];
    }
  }
  return result;
};

