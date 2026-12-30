import { useState } from 'react';
import { Facebook, Instagram, LoaderCircle, MessageCircle, Twitter } from 'lucide-react';
import { toast } from 'sonner';
import { downloadImage } from '@/lib/image-export';
import { socialShareUrl, type SocialNetwork } from '@/lib/social-share';

const networks = [
  { id: 'instagram', label: 'Instagram', icon: Instagram },
  { id: 'facebook', label: 'Facebook', icon: Facebook },
  { id: 'twitter', label: 'Twitter', icon: Twitter },
  { id: 'whatsapp', label: 'WhatsApp', icon: MessageCircle },
] as const;

async function copyText(text: string) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const field = document.createElement('textarea');
  field.value = text;
  field.style.position = 'fixed';
  field.style.opacity = '0';
  document.body.appendChild(field);
  field.select();
  const copied = document.execCommand('copy');
  field.remove();
  if (!copied) throw new Error('Não foi possível copiar o texto.');
}

export function SocialShare({
  title,
  text,
  image = null,
  disabled = false,
}: {
  title: string;
  text: string;
  image?: Blob | null;
  disabled?: boolean;
}) {
  const [busy, setBusy] = useState<SocialNetwork | null>(null);

  async function share(network: SocialNetwork, label: string) {
    setBusy(network);
    try {
      const file = image ? new File([image], 'refugio-versiculo.png', { type: 'image/png' }) : null;
      const canShareImage = file && navigator.canShare?.({ files: [file] });
      const canShareInstagramText = network === 'instagram' && !file && navigator.share;

      if (file && canShareImage) {
        await navigator.share({ files: [file], title, text });
        return;
      }
      if (canShareInstagramText) {
        await navigator.share({ title, text });
        return;
      }

      window.open(socialShareUrl(network, text, window.location.origin), '_blank', 'noopener,noreferrer');

      if (image) {
        downloadImage(image);
        let copied = true;
        try {
          await copyText(text);
        } catch {
          copied = false;
        }
        toast.success(
          copied
            ? `Imagem baixada e legenda copiada. Anexe a imagem no ${label}.`
            : `Imagem baixada. Anexe-a no ${label} e use a legenda exibida no Refúgio.`,
        );
      } else if (network === 'instagram') {
        await copyText(text);
        toast.success('Texto copiado. Cole no seu post do Instagram.');
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        toast('Compartilhamento cancelado.');
      } else {
        toast.error('Não foi possível abrir o compartilhamento. Tente novamente.');
      }
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="social-share">
      <div className="eyebrow">COMPARTILHAR</div>
      <div className="share-grid">
        {networks.map((network) => {
          const Icon = network.icon;
          return (
            <button
              type="button"
              className="share-button"
              key={network.id}
              aria-label={`Compartilhar no ${network.label}`}
              disabled={disabled || busy !== null}
              onClick={() => share(network.id, network.label)}
            >
              {busy === network.id ? <LoaderCircle className="loader" size={17} /> : <Icon size={17} />}
              <span>{network.label}</span>
            </button>
          );
        })}
      </div>
      <p className="share-note">
        No celular, a imagem pode ser enviada pela janela de compartilhamento. No computador, o Refúgio
        prepara a imagem e a legenda quando a rede não aceita o envio direto.
      </p>
    </div>
  );
}
