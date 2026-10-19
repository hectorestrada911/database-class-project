const LABELS: Record<string, string> = {
  javascript: 'JavaScript', typescript: 'TypeScript', 'c++': 'C++', 'c#': 'C#', php: 'PHP', sql: 'SQL', html: 'HTML', css: 'CSS',
  'react native': 'React Native', 'next.js': 'Next.js', 'node.js': 'Node.js', fastapi: 'FastAPI', graphql: 'GraphQL', 'rest api': 'REST APIs',
  grpc: 'gRPC', pytorch: 'PyTorch', tensorflow: 'TensorFlow', 'scikit-learn': 'scikit-learn', postgresql: 'PostgreSQL', mysql: 'MySQL',
  sqlite: 'SQLite', mongodb: 'MongoDB', dynamodb: 'DynamoDB', bigquery: 'BigQuery', rabbitmq: 'RabbitMQ', s3: 'S3', aws: 'AWS', gcp: 'GCP',
  'github actions': 'GitHub Actions', 'ci/cd': 'CI/CD', nlp: 'NLP / LLMs', 'api design': 'API design', '.net core': '.NET Core', ios: 'iOS',
  'machine learning': 'Machine learning', 'system design': 'System design', 'data structures': 'Data structures', 'object oriented': 'Object oriented',
  'test driven development': 'TDD', 'unit testing': 'Unit testing', 'code review': 'Code review', 'data pipelines': 'Data pipelines',
  'mobile development': 'Mobile development', websockets: 'WebSockets',
}

export function skillLabel(s: string): string {
  return LABELS[s] ?? s.charAt(0).toUpperCase() + s.slice(1)
}

/** "an SDSU grad", "a UCLA grad": acronyms go by how the first letter sounds. */
export function article(word: string): string {
  const w = word.trim()
  if (/^[A-Z]{2,}/.test(w)) return /^[AEFHILMNORSX]/.test(w) ? 'an' : 'a'
  return /^[aeiou]/i.test(w) ? 'an' : 'a'
}
