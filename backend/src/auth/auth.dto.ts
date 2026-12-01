import { Transform } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  Length,
  Matches,
  MinLength,
} from 'class-validator';

export class UserCreateDto {
  @ApiProperty({ minLength: 2, maxLength: 60, example: 'Alice' })
  @IsString()
  @Length(2, 60)
  name: string;

  @ApiProperty({ format: 'email', example: 'alice@example.com' })
  @IsEmail()
  email: string;

  @ApiProperty({
    minLength: 8,
    description: 'Requires an uppercase letter, a number, and one of !@#$%^&*.',
    example: 'Passw0rd!',
  })
  @IsString()
  @MinLength(8)
  @Matches(/[A-Z]/, { message: 'A senha deve conter ao menos uma letra maiúscula' })
  @Matches(/[0-9]/, { message: 'A senha deve conter ao menos um número' })
  @Matches(/[!@#$%^&*]/, {
    message: 'A senha deve conter ao menos um caractere especial (!@#$%^&*)',
  })
  password: string;

  @ApiPropertyOptional({
    description: 'Single-use invitation token. Omit it to register as USER.',
  })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' && value.trim() === '' ? undefined : value))
  @IsString()
  @MinLength(1)
  invitationToken?: string;
}

export class UserLoginDto {
  @ApiProperty({ format: 'email', example: 'alice@example.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'Passw0rd!' })
  @IsString()
  password: string;
}

export class CreateInvitationDto {
  @IsEmail()
  email: string;

  @IsIn(['HR', 'ADMIN', 'BUSINESS'])
  role: 'HR' | 'ADMIN' | 'BUSINESS';
}
