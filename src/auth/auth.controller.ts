import { Body, Controller, Post } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

@ApiTags('Autenticacion')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @ApiOperation({ summary: 'Registrar un nuevo usuario' })
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Post('login')
  // RNF-01: Limite de login configurable, con 5 intentos por minuto por defecto.
  @Throttle({
    default: {
      limit: () => Number(process.env.RATE_LIMIT_LOGIN_MAX ?? 5),
      ttl: () => Number(process.env.RATE_LIMIT_LOGIN_TTL ?? 60) * 1000,
    },
  })
  @ApiOperation({ summary: 'Iniciar sesion y obtener el token JWT' })
  @ApiResponse({
    status: 429,
    description: 'Demasiadas solicitudes (Rate Limit).',
  })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }
}
