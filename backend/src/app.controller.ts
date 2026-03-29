import { Controller, Get, Post, Body, Param, ParseIntPipe, UseGuards, Request, Optional } from '@nestjs/common';
import { AppService, Product } from './app.service';
import { JwtAuthGuard } from './auth/jwt-auth.guard';
import { AuthService } from './auth/auth.service';

@Controller('api')
export class AppController {
  constructor(
    private readonly appService: AppService,
    private readonly authService: AuthService,
  ) {}

  @Get('products')
  getProducts(): Product[] {
    return this.appService.getProducts();
  }

  @Get('products/:id')
  getProduct(@Param('id', ParseIntPipe) id: number) {
    return this.appService.getProduct(id);
  }

  @Get('categories')
  getCategories(): string[] {
    return this.appService.getCategories();
  }

  @UseGuards(JwtAuthGuard)
  @Post('orders')
  async createOrder(@Request() req, @Body() body: { items: any[] }) {
    const user = await this.authService.findById(req.user.userId);
    return this.appService.createOrder(body.items, user ?? undefined);
  }

  @UseGuards(JwtAuthGuard)
  @Get('orders')
  getOrders(@Request() req) {
    return this.appService.getOrders(req.user.userId);
  }
}
