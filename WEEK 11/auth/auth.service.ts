import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../../src/prisma/prisma.service';
import { LoginDto } from './login.dto';
import { RegisterDto } from './register.dto';

const BCRYPT_ROUNDS = 10;
const INVALID_CREDENTIALS_MSG = 'Email atau kata sandi salah';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    const existing = await this.prisma.mentorAccount.findUnique({
      where: { email: dto.email },
    });
    if (existing) {
      throw new ConflictException('Email sudah terdaftar');
    }

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    try {
      const account = await this.prisma.mentorAccount.create({
        data: {
          email: dto.email,
          passwordHash,
        },
      });
      return this.issueToken(account.id, account.email);
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictException('Email sudah terdaftar');
      }
      throw err;
    }
  }

  async login(dto: LoginDto) {
    const account = await this.prisma.mentorAccount.findUnique({
      where: { email: dto.email },
    });
    if (!account) {
      throw new UnauthorizedException(INVALID_CREDENTIALS_MSG);
    }

    const valid = await bcrypt.compare(dto.password, account.passwordHash);
    if (!valid) {
      throw new UnauthorizedException(INVALID_CREDENTIALS_MSG);
    }

    return this.issueToken(account.id, account.email);
  }

  private issueToken(id: string, email: string) {
    const accessToken = this.jwtService.sign({ sub: id, email });
    return {
      accessToken,
      account: { id, email },
    };
  }
}
