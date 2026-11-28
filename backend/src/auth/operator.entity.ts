import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('operators')
export class Operator {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 120 })
  nome: string;

  @Column({ unique: true, length: 60 })
  usuario: string;

  @Column({ name: 'senhaHash', select: false })
  senhaHash: string;

  @CreateDateColumn()
  createdAt: Date;
}
