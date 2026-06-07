/**
 * Roles de usuario en RedAlimento.
 * Inspirado en biomímesis (red micelial, polinizadores, receptores).
 */
export type Role = 'donor' | 'pollinator' | 'receptor';

export const ROLE_LABELS: Record<Role, string> = {
  donor: 'Donante (Comercio o Productor)',
  pollinator: 'Polinizador (Voluntario)',
  receptor: 'Receptor (ONG o Banco de Alimentos)',
};

export const ROLE_LABELS_EN: Record<Role, string> = {
  donor: 'I am a Donor',
  pollinator: 'I am a Pollinator',
  receptor: 'I am a Receptor',
};