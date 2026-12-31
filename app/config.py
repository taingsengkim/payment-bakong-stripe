from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    bakong_api_url: str = "https://api-bakong.nbc.gov.kh"
    bakong_access_token: SecretStr = SecretStr("")
    bakong_email: str = ""
    bakong_diagnostics: bool = False
    bakong_account_id: str = ""
    stripe_secret_key: SecretStr = SecretStr("")
    stripe_publishable_key: str = ""
    stripe_webhook_secret: SecretStr = SecretStr("")
    checkout_url: str = "http://127.0.0.1:8001/checkout/"
    checkout_demo: bool = False
    stripe_diagnostics: bool = False
    database_url: str = ""
    order_service_url: str = "http://localhost:9092"
    order_payment_secret: SecretStr = SecretStr("")
    iam_issuer: str = "http://localhost:9000"
    iam_url: str = "http://localhost:9000"
    customer_service_url: str = "http://localhost:9091"
    product_service_url: str = "http://localhost:9090"
    product_admin_role: str = "ADMIN"
