import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
} from 'typeorm';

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
}