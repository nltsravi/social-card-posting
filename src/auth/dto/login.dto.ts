import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class EncryptedLoginDto {
  @ApiProperty({
    description:
      'AES-256-GCM encrypted JSON string containing { "uid": "...", "pwd": "...", "ts": 1733100000000 } in iv.authTag.ciphertext (base64url) format',
    example: 'base64urlIv.base64urlAuthTag.base64urlCiphertext',
  })
  @IsString()
  @IsNotEmpty()
  encryptedCredentials: string;
}
