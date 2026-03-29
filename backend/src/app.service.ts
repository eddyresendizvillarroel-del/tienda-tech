import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { OrderEntity } from './entities/order.entity';
import { UserEntity } from './entities/user.entity';

export interface Product {
  id: number;
  name: string;
  description: string;
  price: number;
  image: string;
  category: string;
  stock: number;
  rating: number;
}

@Injectable()
export class AppService {
  private products: Product[] = [
    { id: 1, name: 'Laptop Pro', description: 'Laptop ultradelgada con procesador de última generación, 16GB RAM y 512GB SSD. Ideal para desarrollo y diseño.', price: 1299.99, category: 'Computadoras', stock: 8, rating: 4.8, image: 'https://picsum.photos/seed/laptop/300/200' },
    { id: 2, name: 'Wireless Headphones', description: 'Auriculares inalámbricos con cancelación de ruido activa, 30 horas de batería y sonido Hi-Fi.', price: 89.99, category: 'Audio', stock: 25, rating: 4.5, image: 'https://picsum.photos/seed/headphones/300/200' },
    { id: 3, name: 'Mechanical Keyboard', description: 'Teclado mecánico RGB con switches Cherry MX, construcción de aluminio y reposamuñecas incluido.', price: 149.99, category: 'Periféricos', stock: 15, rating: 4.7, image: 'https://picsum.photos/seed/keyboard/300/200' },
    { id: 4, name: 'Ultra Monitor 27"', description: 'Monitor IPS 4K de 27 pulgadas, 144Hz, HDR600, ideal para gaming y edición de video.', price: 449.99, category: 'Monitores', stock: 5, rating: 4.9, image: 'https://picsum.photos/seed/monitor/300/200' },
    { id: 5, name: 'Ergonomic Mouse', description: 'Ratón ergonómico vertical con 6 botones programables, DPI ajustable y conexión dual.', price: 59.99, category: 'Periféricos', stock: 30, rating: 4.3, image: 'https://picsum.photos/seed/mouse/300/200' },
    { id: 6, name: 'USB-C Hub', description: 'Hub 7 en 1: HDMI 4K, 3x USB 3.0, SD/MicroSD, USB-C PD 100W. Compatible con Mac y Windows.', price: 34.99, category: 'Accesorios', stock: 40, rating: 4.4, image: 'https://picsum.photos/seed/hub/300/200' },
    { id: 7, name: 'Webcam HD', description: 'Cámara web 1080p a 60fps con micrófono dual, corrección de luz automática y enfoque automático.', price: 74.99, category: 'Accesorios', stock: 18, rating: 4.2, image: 'https://picsum.photos/seed/webcam/300/200' },
    { id: 8, name: 'Bluetooth Speaker', description: 'Altavoz portátil con sonido 360°, resistente al agua IPX7 y 20 horas de batería.', price: 119.99, category: 'Audio', stock: 12, rating: 4.6, image: 'https://picsum.photos/seed/speaker/300/200' },
    { id: 9, name: 'Gaming Chair', description: 'Silla gaming con soporte lumbar ajustable, reposabrazos 4D y reclinación hasta 180°.', price: 299.99, category: 'Mobiliario', stock: 3, rating: 4.5, image: 'https://picsum.photos/seed/chair/300/200' },
    { id: 10, name: 'Standing Desk', description: 'Escritorio eléctrico ajustable en altura (60-125cm), superficie de 140x70cm con gestión de cables.', price: 549.99, category: 'Mobiliario', stock: 2, rating: 4.8, image: 'https://picsum.photos/seed/desk/300/200' },
    { id: 11, name: 'Curved Monitor 34"', description: 'Monitor ultrapanorámico curvo UWQHD, 165Hz, panel VA, ideal para productividad y gaming.', price: 699.99, category: 'Monitores', stock: 4, rating: 4.7, image: 'https://picsum.photos/seed/curved/300/200' },
    { id: 12, name: 'Mini PC', description: 'PC compacto con procesador i7, 32GB RAM, 1TB NVMe. Perfecto como estación de trabajo silenciosa.', price: 399.99, category: 'Computadoras', stock: 10, rating: 4.6, image: 'https://picsum.photos/seed/minipc/300/200' },
  ];

  constructor(
    @InjectRepository(OrderEntity)
    private ordersRepo: Repository<OrderEntity>,
  ) {}

  getProducts(): Product[] {
    return this.products;
  }

  getProduct(id: number): Product | undefined {
    return this.products.find(p => p.id === id);
  }

  getCategories(): string[] {
    return [...new Set(this.products.map(p => p.category))];
  }

  async createOrder(items: { id: number; name: string; price: number; image: string; qty: number }[], user?: UserEntity) {
    const total = items.reduce((sum, item) => sum + item.price * item.qty, 0);

    for (const item of items) {
      const product = this.products.find(p => p.id === item.id);
      if (product) product.stock = Math.max(0, product.stock - item.qty);
    }

    const order = this.ordersRepo.create({ items, total, status: 'confirmado', user });
    const saved = await this.ordersRepo.save(order);

    // Simulate status progression
    setTimeout(async () => {
      await this.ordersRepo.update(saved.id, { status: 'enviado' });
    }, 15000);
    setTimeout(async () => {
      await this.ordersRepo.update(saved.id, { status: 'entregado' });
    }, 30000);

    return saved;
  }

  async getOrders(userId?: number) {
    const where = userId ? { user: { id: userId } } : {};
    return this.ordersRepo.find({ where, order: { date: 'DESC' } });
  }
}
