import { Role } from './role.model';

/**
 * Perfil de usuario tal como vive en la tabla `profiles` de Supabase.
 * Coincide 1:1 con el schema del contrato de API.
 */
export interface UserProfile {
  id: string;
  email: string;
  name: string;
  role: Role;
  location: string;
  created_at: string;
}

/**
 * Payload del registro (Join the Symbiosis).
 */
export interface SignupPayload {
  email: string;
  password: string;
  name: string;
  role: Role;
  location: string;
}

/**
 * Payload del login.
 */
export interface LoginPayload {
  email: string;
  password: string;
}