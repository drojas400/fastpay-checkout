import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Idempotency key per payment attempt: a retried POST (network retry, double
 * click, page reload) returns the same transaction instead of charging twice.
 */
export class AddIdempotencyKey1795895000000 implements MigrationInterface {
  name = 'AddIdempotencyKey1795895000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "transactions" ADD "idempotency_key" uuid`,
    );
    // Rows created before this migration get a random key.
    await queryRunner.query(
      `UPDATE "transactions" SET "idempotency_key" = gen_random_uuid() WHERE "idempotency_key" IS NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "transactions" ALTER COLUMN "idempotency_key" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "transactions" ADD CONSTRAINT "UQ_transactions_idempotency_key" UNIQUE ("idempotency_key")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "transactions" DROP CONSTRAINT "UQ_transactions_idempotency_key"`,
    );
    await queryRunner.query(
      `ALTER TABLE "transactions" DROP COLUMN "idempotency_key"`,
    );
  }
}
