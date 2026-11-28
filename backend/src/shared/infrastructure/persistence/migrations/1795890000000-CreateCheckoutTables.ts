import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateCheckoutTables1795890000000 implements MigrationInterface {
  name = 'CreateCheckoutTables1795890000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "customers" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "full_name" varchar(120) NOT NULL,
        "email" varchar(254) NOT NULL CONSTRAINT "UQ_customers_email" UNIQUE,
        "phone" varchar(20) NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "transactions" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "reference" varchar(64) NOT NULL CONSTRAINT "UQ_transactions_reference" UNIQUE,
        "product_id" uuid NOT NULL CONSTRAINT "FK_transactions_product" REFERENCES "products"("id"),
        "customer_id" uuid NOT NULL CONSTRAINT "FK_transactions_customer" REFERENCES "customers"("id"),
        "quantity" integer NOT NULL CONSTRAINT "CHK_transactions_quantity" CHECK ("quantity" > 0),
        "unit_price_in_cents" integer NOT NULL,
        "product_amount_in_cents" integer NOT NULL,
        "base_fee_in_cents" integer NOT NULL,
        "delivery_fee_in_cents" integer NOT NULL,
        "total_in_cents" integer NOT NULL CONSTRAINT "CHK_transactions_total_positive" CHECK ("total_in_cents" > 0),
        "currency" char(3) NOT NULL,
        "status" varchar(12) NOT NULL DEFAULT 'PENDING'
          CONSTRAINT "CHK_transactions_status" CHECK ("status" IN ('PENDING','APPROVED','DECLINED','VOIDED','ERROR')),
        "provider_transaction_id" varchar(64) CONSTRAINT "UQ_transactions_provider_id" UNIQUE,
        "status_message" varchar(255),
        "client_ip" varchar(45),
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "finalized_at" timestamptz
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_transactions_status" ON "transactions" ("status")`,
    );
    await queryRunner.query(`
      CREATE TABLE "deliveries" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "transaction_id" uuid NOT NULL CONSTRAINT "UQ_deliveries_transaction" UNIQUE
          CONSTRAINT "FK_deliveries_transaction" REFERENCES "transactions"("id"),
        "customer_id" uuid NOT NULL CONSTRAINT "FK_deliveries_customer" REFERENCES "customers"("id"),
        "product_id" uuid NOT NULL CONSTRAINT "FK_deliveries_product" REFERENCES "products"("id"),
        "quantity" integer NOT NULL,
        "recipient_name" varchar(120) NOT NULL,
        "phone" varchar(20) NOT NULL,
        "address" varchar(200) NOT NULL,
        "city" varchar(80) NOT NULL,
        "region" varchar(80) NOT NULL,
        "status" varchar(12) NOT NULL DEFAULT 'PENDING'
          CONSTRAINT "CHK_deliveries_status" CHECK ("status" IN ('PENDING','ASSIGNED','CANCELLED')),
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now()
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "deliveries"`);
    await queryRunner.query(`DROP TABLE "transactions"`);
    await queryRunner.query(`DROP TABLE "customers"`);
  }
}
