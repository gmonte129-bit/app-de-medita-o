export const socialNetworks = ['instagram', 'facebook', 'twitter', 'whatsapp'] as const;
export type SocialNetwork = (typeof socialNetworks)[number];

export function socialShareUrl(network: SocialNetwork, text: string, origin: string) {
  const encodedText = encodeURIComponent(text);
  switch (network) {
    case 'instagram':
      return 'https://www.instagram.com/';
    case 'facebook':
      return `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(origin)}&quote=${encodedText}`;
    case 'twitter':
      return `https://twitter.com/intent/tweet?text=${encodedText}`;
    case 'whatsapp':
      return `https://wa.me/?text=${encodedText}`;
  }
}
