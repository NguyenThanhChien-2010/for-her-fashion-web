import * as Joi from "joi";

export const appConfigValidationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid("development", "production", "test")
    .default("development"),
  PORT: Joi.number().port().default(3000),
  API_PREFIX: Joi.string().default("api/v1"),
  DATABASE_URL: Joi.string().required(),

  SMTP_HOST: Joi.string().hostname().default("mail.forherstore.vn"),
  SMTP_PORT: Joi.number().valid(465, 587).default(587),
  SMTP_USER: Joi.string().email().default("admin@forherstore.vn"),
  SMTP_PASSWORD: Joi.string()
    .allow("")
    .default("")
    .when("NODE_ENV", {
      is: "production",
      then: Joi.string().min(1).required(),
    }),
  SMTP_FROM: Joi.string().email().default("admin@forherstore.vn"),
  FRONTEND_URL: Joi.string()
    .uri({ scheme: ["http", "https"] })
    .default("http://localhost:5173"),

  JWT_SECRET: Joi.string().min(16).optional(),
  JWT_ACCESS_SECRET: Joi.string().min(16).optional(),
  JWT_REFRESH_SECRET: Joi.string().min(16).optional(),
  JWT_ACCESS_EXPIRES_IN: Joi.string().default("15m"),
  JWT_REFRESH_EXPIRES_IN: Joi.string().default("7d"),
  JWT_REMEMBER_ME_EXPIRES_IN: Joi.string().default("30d"),

  MAX_FILE_SIZE_MB: Joi.number().positive().default(5),
  UPLOAD_DEST: Joi.string().default("./uploads"),
  REVIEW_MEDIA_ORIGIN: Joi.string().uri({ scheme: ["http", "https"] }).optional(),
  THROTTLE_TTL_SECONDS: Joi.number().positive().default(60),
  THROTTLE_LIMIT: Joi.number().positive().default(100),
  ALLOWED_ORIGINS: Joi.string().allow("").default(""),

  KIOT_ENABLED: Joi.boolean().truthy("true").falsy("false").default(false),
  KIOT_CLIENT_ID: Joi.when("KIOT_ENABLED", {
    is: true,
    then: Joi.string().min(1).required(),
    otherwise: Joi.string().allow("").default(""),
  }),
  KIOT_CLIENT_SECRET: Joi.when("KIOT_ENABLED", {
    is: true,
    then: Joi.string().min(1).required(),
    otherwise: Joi.string().allow("").default(""),
  }),
  KIOT_RETAILER: Joi.when("KIOT_ENABLED", {
    is: true,
    then: Joi.string().min(1).required(),
    otherwise: Joi.string().allow("").default(""),
  }),
  KIOT_BRANCH_ID: Joi.when("KIOT_ENABLED", {
    is: true,
    then: Joi.number().integer().positive().required(),
    otherwise: Joi.number().integer().positive().optional(),
  }),
  KIOT_BASE_URL: Joi.string()
    .uri({ scheme: ["https"] })
    .default("https://public.kiotapi.com"),
  KIOT_TOKEN_URL: Joi.string()
    .uri({ scheme: ["https"] })
    .default("https://id.kiotviet.vn/connect/token"),
  KIOT_REQUEST_TIMEOUT_MS: Joi.number()
    .integer()
    .min(1000)
    .max(120000)
    .default(30000),
  KIOT_SYNC_INTERVAL_MS: Joi.number()
    .integer()
    .min(1000)
    .max(3600000)
    .default(15000),
  KIOT_SYNC_BATCH_SIZE: Joi.number().integer().min(1).max(100).default(20),
  KIOT_INVENTORY_INTERVAL_MS: Joi.number().integer().min(15000).max(3600000).default(60000),
  KIOT_MAX_RETRIES: Joi.number().integer().min(1).max(20).default(8),
  KIOT_TEST_MODE: Joi.boolean().truthy("true").falsy("false").default(false),

  MOMO_ENABLED: Joi.boolean().truthy("true").falsy("false").default(false),
  MOMO_ENDPOINT: Joi.when("MOMO_ENABLED", {
    is: true,
    then: Joi.string()
      .uri({ scheme: ["https"] })
      .required(),
    otherwise: Joi.string().allow("").default(""),
  }),
  MOMO_PARTNER_CODE: Joi.when("MOMO_ENABLED", {
    is: true,
    then: Joi.string().min(1).required(),
    otherwise: Joi.string().allow("").default(""),
  }),
  MOMO_ACCESS_KEY: Joi.when("MOMO_ENABLED", {
    is: true,
    then: Joi.string().min(1).required(),
    otherwise: Joi.string().allow("").default(""),
  }),
  MOMO_SECRET_KEY: Joi.when("MOMO_ENABLED", {
    is: true,
    then: Joi.string().min(16).required(),
    otherwise: Joi.string().allow("").default(""),
  }),
  MOMO_REDIRECT_URL: Joi.when("MOMO_ENABLED", {
    is: true,
    then: Joi.string()
      .uri({ scheme: ["http", "https"] })
      .required(),
    otherwise: Joi.string().allow("").default(""),
  }),
  MOMO_IPN_URL: Joi.when("MOMO_ENABLED", {
    is: true,
    then: Joi.string()
      .uri({ scheme: ["http", "https"] })
      .required(),
    otherwise: Joi.string().allow("").default(""),
  }),
  MOMO_ORDER_INFO: Joi.when("MOMO_ENABLED", {
    is: true,
    then: Joi.string().min(1).required(),
    otherwise: Joi.string().allow("").default(""),
  }),
  MOMO_REQUEST_TIMEOUT_MS: Joi.number()
    .integer()
    .min(5000)
    .max(120000)
    .default(30000),

  VNPAY_ENABLED: Joi.boolean().truthy("true").falsy("false").default(false),
  VNPAY_MOCK_ENABLED: Joi.when("NODE_ENV", {
    is: "production",
    then: Joi.boolean().valid(false).default(false),
    otherwise: Joi.boolean().truthy("true").falsy("false").default(false),
  }),
  VNPAY_MOCK_DEMO_URL: Joi.string()
    .uri({ scheme: ["http", "https"] })
    .default("https://sandbox.vnpayment.vn/tryitnow/Home/CreateOrder"),
  VNPAY_PAYMENT_URL: Joi.when("VNPAY_ENABLED", {
    is: true,
    then: Joi.string()
      .uri({ scheme: ["https"] })
      .required(),
    otherwise: Joi.string()
      .uri({ scheme: ["https"] })
      .default("https://sandbox.vnpayment.vn/paymentv2/vpcpay.html"),
  }),
  VNPAY_TMN_CODE: Joi.when("VNPAY_ENABLED", {
    is: true,
    then: Joi.string().min(1).max(32).required(),
    otherwise: Joi.string().allow("").default(""),
  }),
  VNPAY_HASH_SECRET: Joi.when("VNPAY_ENABLED", {
    is: true,
    then: Joi.string().min(16).required(),
    otherwise: Joi.string().allow("").default(""),
  }),
  VNPAY_RETURN_URL: Joi.when("VNPAY_ENABLED", {
    is: true,
    then: Joi.string()
      .uri({ scheme: ["http", "https"] })
      .required(),
    otherwise: Joi.string().allow("").default(""),
  }),
  VNPAY_ORDER_INFO: Joi.when("VNPAY_ENABLED", {
    is: true,
    then: Joi.string().min(1).max(255).required(),
    otherwise: Joi.string().allow("").default(""),
  }),
}).or("JWT_SECRET", "JWT_ACCESS_SECRET");
