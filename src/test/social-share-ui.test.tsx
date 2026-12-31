import {afterEach,describe,it,expect,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {SocialShare} from '@/components/social-share';
vi.mock('sonner',()=>({toast:Object.assign(vi.fn(),{success:vi.fn(),error:vi.fn()})}));
vi.mock('@/lib/image-export',()=>({downloadImage:vi.fn()}));
afterEach(()=>{cleanup();vi.restoreAllMocks();});
describe('Compartilhamento no celular',()=>{
 it('envia a imagem pela janela nativa sem abrir uma rede automaticamente',async()=>{
  const share=vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>true});
  Object.defineProperty(navigator,'share',{configurable:true,value:share});
  const open=vi.spyOn(window,'open').mockImplementation(()=>null);
  render(<SocialShare title="A Palavra" text="Fé e esperança" image={new Blob(['imagem'],{type:'image/png'})}/>);
  fireEvent.click(screen.getByRole('button',{name:'Compartilhar no Instagram'}));
  await waitFor(()=>expect(share).toHaveBeenCalledTimes(1));
  expect(share.mock.calls[0]?.[0].files[0].name).toBe('refugio-versiculo.png');
  expect(open).not.toHaveBeenCalled();
 });
 it('não transmite nada antes de o usuário escolher compartilhar',()=>{
  const share=vi.fn();
  Object.defineProperty(navigator,'share',{configurable:true,value:share});
  const open=vi.spyOn(window,'open').mockImplementation(()=>null);
  render(<SocialShare title="Meditação" text="Oração pessoal"/>);
  expect(share).not.toHaveBeenCalled();expect(open).not.toHaveBeenCalled();
 });
});
