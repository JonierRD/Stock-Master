# Limitacion de solicitudes - RNF-01

El limite general de la API es de 100 solicitudes por IP, por endpoint, cada
60 segundos. El inicio de sesion permite 5 intentos por IP cada 60 segundos.
Al superar cualquiera de los limites, la API responde HTTP 429.

Los valores se pueden configurar con estas variables de entorno:

```env
RATE_LIMIT_TTL=60
RATE_LIMIT_MAX=100
RATE_LIMIT_LOGIN_TTL=60
RATE_LIMIT_LOGIN_MAX=5
```

El guard se aplica unicamente a solicitudes HTTP; no limita mensajes de
Socket.IO.
