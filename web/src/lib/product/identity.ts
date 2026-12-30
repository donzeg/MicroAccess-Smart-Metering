export const developer = {
  name: 'CodeNova Innovations Limited',
  registration: 'RC 7144941',
  website: 'https://codenova-in.com',
  email: 'hello@codenova.cc'
};

export const release = '0.1.0';
export const defaultBrand = { name: 'MicroAccess', customLogo: false };
export const information = {
  about: 'About',
  support: 'Support',
  privacy: 'Privacy',
  terms: 'Terms'
} as const;

export type Section = keyof typeof information;
export function isInformationSection(value: string): value is Section {
  return Object.hasOwn(information, value);
}
