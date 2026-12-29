/**
 * The public test version: made-up data and no login.
 * It can only be on when no database is configured, so it can never open real data.
 */
export const isDemo = () => process.env.DEMO_MODE === "1" && !process.env.SUPABASE_URL && !process.env.SUPABASE_SERVICE_ROLE_KEY;
