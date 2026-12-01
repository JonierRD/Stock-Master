import { Body, Controller, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  RateLimitLogin,
  RateLimitRegister,
} from '../rate-limit/decorators/rate-limit.decorators';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

@ApiTags('Autenticacion')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @RateLimitRegister()
  @ApiOperation({ summary: 'Registrar un nuevo usuario' })
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Post('login')
  @RateLimitLogin()
  @ApiOperation({ summary: 'Iniciar sesion y obtener el token JWT' })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }
}
