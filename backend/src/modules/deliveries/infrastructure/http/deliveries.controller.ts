import { Controller, Get, Inject, Param, ParseUUIDPipe } from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiProperty,
  ApiTags,
} from '@nestjs/swagger';
import {
  domainErrorToHttp,
  invalidIdException,
} from '../../../../shared/infrastructure/http/error-response';
import {
  DELIVERY_REPOSITORY,
  deliveryNotFound,
  type DeliveryRepository,
} from '../../domain/delivery';

export class DeliveryResponse {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) transactionId!: string;
  @ApiProperty({ format: 'uuid' }) productId!: string;
  @ApiProperty({ example: 1 }) quantity!: number;
  @ApiProperty({ example: 'Dewin Rojas' }) recipientName!: string;
  @ApiProperty({ example: 'Calle 123 # 45-67' }) address!: string;
  @ApiProperty({ example: 'Bogotá' }) city!: string;
  @ApiProperty({ example: 'Cundinamarca' }) region!: string;
  @ApiProperty({ enum: ['PENDING', 'ASSIGNED', 'CANCELLED'] }) status!: string;
  @ApiProperty() updatedAt!: string;
}

@ApiTags('deliveries')
@Controller('deliveries')
export class DeliveriesController {
  constructor(
    @Inject(DELIVERY_REPOSITORY)
    private readonly deliveries: DeliveryRepository,
  ) {}

  @Get(':id')
  @ApiOkResponse({ type: DeliveryResponse })
  @ApiNotFoundResponse({ description: 'DELIVERY_NOT_FOUND' })
  async findOne(
    @Param('id', new ParseUUIDPipe({ exceptionFactory: invalidIdException }))
    id: string,
  ): Promise<DeliveryResponse> {
    const delivery = await this.deliveries.findById(id);
    if (!delivery) throw domainErrorToHttp(deliveryNotFound(id));
    return { ...delivery, updatedAt: delivery.updatedAt.toISOString() };
  }
}
