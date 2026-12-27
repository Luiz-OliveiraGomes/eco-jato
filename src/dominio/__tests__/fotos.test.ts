import { reduzirFoto } from '../fotos';


describe('tamanho da foto', () => {
  it('reduz pelo lado maior', () => {
    expect(reduzirFoto(4000, 3000)).toEqual({ width: 1600 });
    expect(reduzirFoto(3000, 4000)).toEqual({ height: 1600 });
  });
  it('não aumenta foto pequena', () => {
    expect(reduzirFoto(1600, 900)).toBeNull();
  });
});
