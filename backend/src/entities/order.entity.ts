import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne } from 'typeorm';
import { UserEntity } from './user.entity';

@Entity('orders')
export class OrderEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'simple-json' })
  items: { id: number; name: string; price: number; image: string; qty: number }[];

  @Column({ type: 'real' })
  total: number;

  @Column({ default: 'confirmado' })
  status: string;

  @CreateDateColumn()
  date: Date;

  @ManyToOne(() => UserEntity, (user) => user.orders)
  user: UserEntity;
}
