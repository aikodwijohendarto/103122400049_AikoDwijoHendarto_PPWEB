import { ArgumentsHost, Catch, ExceptionFilter, HttpException } from '@nestjs/common';
import { Request, Response } from 'express';

@Catch(HttpException)
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: HttpException, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const statusCode = exception.getStatus();
    const res = exception.getResponse();

    let message: string | string[] = exception.message;
    if (typeof res === 'object' && res !== null && 'message' in res) {
      message = (res as { message: string | string[] }).message;
    }

    response.status(statusCode).json({
      statusCode,
      path: request.url,
      message,
    });
  }
}
