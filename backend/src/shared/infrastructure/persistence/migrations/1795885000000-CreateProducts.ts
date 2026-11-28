import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateProducts1795885000000 implements MigrationInterface {
  name = 'CreateProducts1795885000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "products" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "name_es" varchar(120) NOT NULL,
        "name_en" varchar(120) NOT NULL,
        "description_es" text NOT NULL,
        "description_en" text NOT NULL,
        "price_in_cents" integer NOT NULL CONSTRAINT "CHK_products_price_positive" CHECK ("price_in_cents" > 0),
        "currency" char(3) NOT NULL DEFAULT 'COP',
        "stock" integer NOT NULL CONSTRAINT "CHK_products_stock_non_negative" CHECK ("stock" >= 0),
        "image_key" varchar(80) NOT NULL,
        "position" smallint NOT NULL DEFAULT 0,
        "created_at" timestamptz NOT NULL DEFAULT now()
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "products"`);
  }
}
