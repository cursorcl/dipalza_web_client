import type { Feature, FeatureCollection, MultiPolygon, Polygon } from 'geojson';
import { ComunaTerritorioDTO, RepartoVendedorDTO, TerritorioDTO } from './models/model';
import {
  ComunaTerritorio, comunasDelTerritorio, contenidoPopupComuna, contornoExterior, vendedorPrincipal,
} from './capa-territorio';

type GeoComunas = FeatureCollection<Polygon | MultiPolygon, { comuna: string }>;

const cuadrado = (lon: number, lat: number, lado = 0.1): Polygon => ({
  type: 'Polygon',
  coordinates: [[[lon, lat], [lon + lado, lat], [lon + lado, lat + lado], [lon, lat + lado], [lon, lat]]],
});
const feature = (comuna: string, geometry: Polygon): Feature<Polygon, { comuna: string }> =>
  ({ type: 'Feature', properties: { comuna }, geometry });
const reparto = (codigoVendedor: string | null, clientes: number, ...rutas: [string | null, string | null, number][]): RepartoVendedorDTO =>
  ({ codigoVendedor, clientes, rutas: rutas.map(([codigo, descripcion, n]) => ({ codigo, descripcion, clientes: n })) });
const comunaDto = (comuna: string, ...r: RepartoVendedorDTO[]): ComunaTerritorioDTO =>
  ({ comuna, clientes: r.reduce((s, x) => s + x.clientes, 0), reparto: r });
const territorio = (...comunas: ComunaTerritorioDTO[]): TerritorioDTO =>
  ({ comunas, sinComuna: { clientes: 0, ciudades: [] } });

const papudoDto = comunaDto('Papudo', reparto('002', 98, ['002', 'PAPUDO', 98]), reparto('012', 23, ['001', 'LA LIGUA', 23]));
const geo: GeoComunas = { type: 'FeatureCollection', features: [feature('Papudo', cuadrado(-71.4, -32.5)), feature('Olmué', cuadrado(-71.2, -33.0))] };
const nombres: Record<string, string> = { '002': 'Cristian Pavez', '012': 'Mauro Huiman' };
const nombreDe = (codigo: string | null) => codigo ? nombres[codigo] ?? codigo : 'Sin vendedor';

describe('capa-territorio', () => {
  describe('vendedorPrincipal', () => {
    it('ignora a los clientes sin vendedor', () => {
      expect(vendedorPrincipal([reparto(null, 62), reparto('013', 338), reparto('012', 228)])).toBe('013');
    });

    it('devuelve null si solo hay clientes sin vendedor', () => {
      expect(vendedorPrincipal([reparto(null, 40)])).toBeNull();
    });
  });

  describe('comunasDelTerritorio', () => {
    it('deja solo las comunas con polígono y sobre el umbral', () => {
      const dto = territorio(papudoDto, comunaDto('Olmué', reparto('012', 34)), comunaDto('Santiago', reparto(null, 95)));

      const comunas = comunasDelTerritorio(geo, dto);

      expect(comunas.map(c => c.comuna)).toEqual(['Papudo']);
      expect(comunas[0].principal).toBe('002');
      expect(comunas[0].participacion).toBe(81);
      expect(comunas[0].clientes).toBe(121);
      expect(comunas[0].feature.properties.comuna).toBe('Papudo');
    });
  });

  describe('contenidoPopupComuna', () => {
    const papudo = (): ComunaTerritorio => comunasDelTerritorio(geo, territorio(papudoDto))[0];

    it('separa quién cubre de quién más atiende, con sus rutas', () => {
      const html = contenidoPopupComuna(papudo(), nombreDe, () => '#000');

      expect(html).toContain('Papudo');
      expect(html).toContain('Cubre (81%)');
      expect(html).toContain('Cristian Pavez');
      expect(html).toContain('También atienden aquí');
      expect(html).toContain('Mauro Huiman');
      expect(html).toContain('LA LIGUA');
      expect(html).toContain('>23<');
      expect(html.indexOf('Cristian Pavez')).toBeLessThan(html.indexOf('También atienden aquí'));
    });

    it('sin otros vendedores no muestra la sección', () => {
      const solo = comunasDelTerritorio(geo, territorio(comunaDto('Papudo', reparto('002', 98, ['002', 'PAPUDO', 98]))))[0];

      expect(contenidoPopupComuna(solo, nombreDe, () => '#000')).not.toContain('También atienden aquí');
    });

    it('escapa el HTML de nombres y rutas', () => {
      const raro = comunasDelTerritorio(geo, territorio(comunaDto('Papudo', reparto('002', 98, ['002', 'R&"<', 98]))))[0];

      const html = contenidoPopupComuna(raro, () => '<b>&"', () => '#000');

      expect(html).toContain('&lt;b&gt;&amp;&quot;');
      expect(html).toContain('R&amp;&quot;&lt;');
      expect(html).not.toContain('<b>&"');
    });

    it('un cliente sin ruta se muestra como Sin ruta', () => {
      const sinRuta = comunasDelTerritorio(geo, territorio(comunaDto('Papudo', reparto('002', 98, [null, null, 98]))))[0];

      expect(contenidoPopupComuna(sinRuta, nombreDe, () => '#000')).toContain('Sin ruta');
    });
  });

  describe('contornoExterior', () => {
    it('une dos comunas vecinas en un solo polígono', async () => {
      const dto = territorio(comunaDto('A', reparto('1', 40)), comunaDto('B', reparto('1', 40)));
      const vecinas: GeoComunas = { type: 'FeatureCollection', features: [feature('A', cuadrado(-71.4, -32.5)), feature('B', cuadrado(-71.3, -32.5))] };

      const contorno = await contornoExterior(comunasDelTerritorio(vecinas, dto));

      expect(contorno!.geometry.type).toBe('Polygon');
      expect((contorno!.geometry as Polygon).coordinates.length).toBe(1);
    });

    it('sin comunas devuelve null', async () => {
      expect(await contornoExterior([])).toBeNull();
    });
  });
});
