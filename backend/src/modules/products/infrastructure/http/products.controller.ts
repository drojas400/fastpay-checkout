import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiNotFoundResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { match } from '../../../../shared/domain/result';
import {
  domainErrorToHttp,
  invalidIdException,
} from '../../../../shared/infrastructure/http/error-response';
import { GetProductUseCase } from '../../application/get-product.use-case';
import { ListProductsUseCase } from '../../application/list-products.use-case';
import { ProductResponse } from './product.response';

/** Driving adapter: translates HTTP <-> use cases. No business logic here. */
@ApiTags('products')
@Controller('products')
export class ProductsController {
  constructor(
    private readonly listProducts: ListProductsUseCase,
    private readonly getProduct: GetProductUseCase,
  ) {}

  @Get()
  @ApiOkResponse({ type: ProductResponse, isArray: true })
  async list(): Promise<ProductResponse[]> {
    const result = await this.listProducts.execute();
    return match(result, {
      ok: (products) => products.map((p) => ProductResponse.fromDomain(p)),
      err: (e) => {
        throw domainErrorToHttp(e);
      },
    });
  }

  @Get(':id')
  @ApiOkResponse({ type: ProductResponse })
  @ApiNotFoundResponse({ description: 'PRODUCT_NOT_FOUND' })
  async findOne(
    @Param('id', new ParseUUIDPipe({ exceptionFactory: invalidIdException }))
    id: string,
  ): Promise<ProductResponse> {
    const result = await this.getProduct.execute(id);
    return match(result, {
      ok: (product) => ProductResponse.fromDomain(product),
      err: (e) => {
        throw domainErrorToHttp(e);
      },
    });
  }
}
