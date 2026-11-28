import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Operator } from '../auth/operator.entity.js';

@Entity('sessions')
export class Session {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true, length: 6 })
  pin: string;

  @Column({ default: 'PENDENTE' })
  status: string;

  @CreateDateColumn()
  createdAt: Date;

  @Column({ type: 'jsonb', nullable: true })
  resultado: any;

  @Column({ type: 'timestamp', nullable: true })
  finishedAt: Date | null;

  @ManyToOne(() => Operator, { nullable: true, eager: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'operatorId' })
  operator: Operator | null;
}
