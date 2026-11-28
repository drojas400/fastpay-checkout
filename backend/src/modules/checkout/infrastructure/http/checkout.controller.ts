import { Controller, Get, Header } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import { match } from '../../../../shared/domain/result';
import { domainErrorToHttp } from '../../../../shared/infrastructure/http/error-response';
import { GetCheckoutConfigUseCase } from '../../application/get-checkout-config.use-case';
import { CheckoutConfigResponse } from './checkout-config.response';

@ApiTags('checkout')
@Controller('checkout')
export class CheckoutController {
  constructor(private readonly getConfig: GetCheckoutConfigUseCase) {}

  @Get('config')
  // Acceptance tokens are short-lived: never cache this response.
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({ type: CheckoutConfigResponse })
  @ApiServiceUnavailableResponse({ description: 'PAYMENT_GATEWAY_UNAVAILABLE' })
  async config(): Promise<CheckoutConfigResponse> {
    return match(await this.getConfig.execute(), {
      ok: (config) => CheckoutConfigResponse.fromDomain(config),
      err: (e) => {
        throw domainErrorToHttp(e);
      },
    });
  }
}
