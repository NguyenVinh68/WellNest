process.env.NODE_ENV = "test";
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "mysql://wellnest:wellnest_dev@127.0.0.1:3306/wellnest_test";
process.env.SESSION_SECRET = "test-secret-test-secret-test-secret-123456";
process.env.ALLOW_REGISTRATION = "true";
process.env.AI_DAILY_LIMIT = "2";
