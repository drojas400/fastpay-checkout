import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Dummy catalog required by the challenge (no endpoint creates products).
 * Fixed UUIDs keep links and tests stable across environments.
 */
export class SeedProducts1795885000001 implements MigrationInterface {
  name = 'SeedProducts1795885000001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `INSERT INTO "products"
        ("id", "name_es", "name_en", "description_es", "description_en", "price_in_cents", "currency", "stock", "image_key", "position")
       VALUES
        ($1, $2, $3, $4, $5, $6, 'COP', $7, $8, 1),
        ($9, $10, $11, $12, $13, $14, 'COP', $15, $16, 2),
        ($17, $18, $19, $20, $21, $22, 'COP', $23, $24, 3),
        ($25, $26, $27, $28, $29, $30, 'COP', $31, $32, 4)`,
      [
        '8f1c2d3e-4a5b-4c6d-8e7f-0a1b2c3d4e01',
        'Taladro percutor inalámbrico 20V',
        'Cordless Hammer Drill 20V',
        'Taladro percutor con batería de litio de 20V, mandril de 13 mm, 2 velocidades y luz LED. Ideal para perforar concreto, madera y metal.',
        '20V lithium-ion hammer drill with a 13 mm chuck, 2 speeds and LED light. Ideal for drilling concrete, wood and metal.',
        38990000,
        10,
        'hammer-drill',

        '8f1c2d3e-4a5b-4c6d-8e7f-0a1b2c3d4e02',
        'Pulidora angular inalámbrica 4½"',
        'Cordless Angle Grinder 4½"',
        'Pulidora de 115 mm con batería de 20V, empuñadura lateral y guarda de protección. Para cortar, desbastar y pulir.',
        '115 mm grinder with a 20V battery, side handle and safety guard. For cutting, grinding and polishing.',
        21990000,
        6,
        'angle-grinder',

        '8f1c2d3e-4a5b-4c6d-8e7f-0a1b2c3d4e03',
        'Juego de destornilladores y puntas 32 piezas',
        '32-Piece Screwdriver and Bit Set',
        'Destornilladores de pala y estrella, mango de trinquete y puntas intercambiables en estuche rígido.',
        'Flat and Phillips screwdrivers, ratchet handle and interchangeable bits in a hard case.',
        7990000,
        15,
        'screwdriver-set-32',

        '8f1c2d3e-4a5b-4c6d-8e7f-0a1b2c3d4e04',
        'Maletín de herramientas 100 piezas',
        '100-Piece Tool Kit',
        'Martillo, alicates, llaves combinadas, copas, llaves hexagonales, flexómetro de 5 m, nivel y más, en maletín resistente.',
        'Hammer, pliers, combination wrenches, sockets, hex keys, 5 m tape measure, level and more in a sturdy case.',
        24990000,
        3,
        'tool-kit-100',
      ],
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM "products" WHERE "id" IN ($1, $2, $3, $4)`,
      [
        '8f1c2d3e-4a5b-4c6d-8e7f-0a1b2c3d4e01',
        '8f1c2d3e-4a5b-4c6d-8e7f-0a1b2c3d4e02',
        '8f1c2d3e-4a5b-4c6d-8e7f-0a1b2c3d4e03',
        '8f1c2d3e-4a5b-4c6d-8e7f-0a1b2c3d4e04',
      ],
    );
  }
}
