import * as topojson from 'topojson-client';
import countries50m from 'world-atlas/countries-50m.json';
import type { AirportStatic, ContinentId, CountryStatic } from './types';

export const WORLD_WIDTH = 2400;
export const WORLD_HEIGHT = 1440;
export const MIN_LAT = -86;
export const MAX_LAT = 84.5;
export const LAT_SPAN = MAX_LAT - MIN_LAT;

export function projectGeo(lon: number, lat: number): [number, number] {
  const clampedLat = Math.max(MIN_LAT, Math.min(MAX_LAT, lat));
  const x = ((lon + 180) / 360) * WORLD_WIDTH;
  const y = ((MAX_LAT - clampedLat) / LAT_SPAN) * WORLD_HEIGHT;
  return [x, y];
}

export function unprojectWorld(worldX: number, worldY: number): [number, number] {
  const lon = (worldX / WORLD_WIDTH) * 360 - 180;
  const lat = MAX_LAT - (worldY / WORLD_HEIGHT) * LAT_SPAN;
  return [lon, lat];
}

interface CountryMetaSpec {
  iso3: string;
  nameRu: string;
  mapLabel?: string;
  continent: ContinentId;
  unlockCost: number;
  baseGdpIndex: number;
  landingFee: number;
  taxRate: number;
  isSnowy?: boolean;
}

const COUNTRY_META_BY_ISO_NUM: Record<string, CountryMetaSpec> = {
  // Independent Crimea (custom sovereign state in June 2013 setting)
  CRM: { iso3: 'CRM', nameRu: 'Республика Крым', mapLabel: 'Крым', continent: 'Europe', unlockCost: 14_000_000, baseGdpIndex: 1.65, landingFee: 380, taxRate: 0.08 },
  '804': { iso3: 'UKR', nameRu: 'Украина', continent: 'Europe', unlockCost: 18_000_000, baseGdpIndex: 1.35, landingFee: 620, taxRate: 0.14 },
  '643': { iso3: 'RUS', nameRu: 'Россия', continent: 'Europe', unlockCost: 42_000_000, baseGdpIndex: 2.15, landingFee: 950, taxRate: 0.18 },
  '112': { iso3: 'BLR', nameRu: 'Беларусь', continent: 'Europe', unlockCost: 12_000_000, baseGdpIndex: 1.15, landingFee: 500, taxRate: 0.14 },
  '616': { iso3: 'POL', nameRu: 'Польша', continent: 'Europe', unlockCost: 22_000_000, baseGdpIndex: 1.75, landingFee: 750, taxRate: 0.16 },
  '276': { iso3: 'DEU', nameRu: 'Германия', continent: 'Europe', unlockCost: 38_000_000, baseGdpIndex: 2.85, landingFee: 1450, taxRate: 0.22 },
  '250': { iso3: 'FRA', nameRu: 'Франция', continent: 'Europe', unlockCost: 35_000_000, baseGdpIndex: 2.65, landingFee: 1380, taxRate: 0.23 },
  '826': { iso3: 'GBR', nameRu: 'Великобритания', mapLabel: 'Британия', continent: 'Europe', unlockCost: 38_000_000, baseGdpIndex: 2.80, landingFee: 1550, taxRate: 0.21 },
  '380': { iso3: 'ITA', nameRu: 'Италия', continent: 'Europe', unlockCost: 28_000_000, baseGdpIndex: 2.25, landingFee: 1120, taxRate: 0.20 },
  '724': { iso3: 'ESP', nameRu: 'Испания', continent: 'Europe', unlockCost: 26_000_000, baseGdpIndex: 2.10, landingFee: 980, taxRate: 0.19 },
  '620': { iso3: 'PRT', nameRu: 'Португалия', continent: 'Europe', unlockCost: 16_000_000, baseGdpIndex: 1.55, landingFee: 780, taxRate: 0.18 },
  '528': { iso3: 'NLD', nameRu: 'Нидерланды', continent: 'Europe', unlockCost: 25_000_000, baseGdpIndex: 2.40, landingFee: 1220, taxRate: 0.21 },
  '056': { iso3: 'BEL', nameRu: 'Бельгия', continent: 'Europe', unlockCost: 19_000_000, baseGdpIndex: 2.05, landingFee: 1050, taxRate: 0.22 },
  '756': { iso3: 'CHE', nameRu: 'Швейцария', continent: 'Europe', unlockCost: 29_000_000, baseGdpIndex: 2.75, landingFee: 1400, taxRate: 0.16 },
  '040': { iso3: 'AUT', nameRu: 'Австрия', continent: 'Europe', unlockCost: 20_000_000, baseGdpIndex: 2.10, landingFee: 1020, taxRate: 0.20 },
  '203': { iso3: 'CZE', nameRu: 'Чехия', continent: 'Europe', unlockCost: 17_000_000, baseGdpIndex: 1.70, landingFee: 760, taxRate: 0.16 },
  '348': { iso3: 'HUN', nameRu: 'Венгрия', continent: 'Europe', unlockCost: 15_000_000, baseGdpIndex: 1.50, landingFee: 680, taxRate: 0.16 },
  '642': { iso3: 'ROU', nameRu: 'Румыния', continent: 'Europe', unlockCost: 15_000_000, baseGdpIndex: 1.45, landingFee: 640, taxRate: 0.15 },
  '100': { iso3: 'BGR', nameRu: 'Болгария', continent: 'Europe', unlockCost: 13_000_000, baseGdpIndex: 1.30, landingFee: 580, taxRate: 0.13 },
  '300': { iso3: 'GRC', nameRu: 'Греция', continent: 'Europe', unlockCost: 18_000_000, baseGdpIndex: 1.65, landingFee: 820, taxRate: 0.18 },
  '752': { iso3: 'SWE', nameRu: 'Швеция', continent: 'Europe', unlockCost: 23_000_000, baseGdpIndex: 2.20, landingFee: 1080, taxRate: 0.22 },
  '578': { iso3: 'NOR', nameRu: 'Норвегия', continent: 'Europe', unlockCost: 24_000_000, baseGdpIndex: 2.35, landingFee: 1180, taxRate: 0.22 },
  '246': { iso3: 'FIN', nameRu: 'Финляндия', continent: 'Europe', unlockCost: 19_000_000, baseGdpIndex: 1.95, landingFee: 940, taxRate: 0.20 },
  '208': { iso3: 'DNK', nameRu: 'Дания', continent: 'Europe', unlockCost: 20_000_000, baseGdpIndex: 2.15, landingFee: 1050, taxRate: 0.21 },
  '352': { iso3: 'ISL', nameRu: 'Исландия', continent: 'Europe', unlockCost: 14_000_000, baseGdpIndex: 1.45, landingFee: 750, taxRate: 0.18 },
  '372': { iso3: 'IRL', nameRu: 'Ирландия', continent: 'Europe', unlockCost: 19_000_000, baseGdpIndex: 2.00, landingFee: 960, taxRate: 0.15 },
  '688': { iso3: 'SRB', nameRu: 'Сербия', continent: 'Europe', unlockCost: 12_000_000, baseGdpIndex: 1.25, landingFee: 540, taxRate: 0.14 },
  '191': { iso3: 'HRV', nameRu: 'Хорватия', continent: 'Europe', unlockCost: 14_000_000, baseGdpIndex: 1.45, landingFee: 660, taxRate: 0.16 },
  '498': { iso3: 'MDA', nameRu: 'Молдова', continent: 'Europe', unlockCost: 10_000_000, baseGdpIndex: 1.05, landingFee: 420, taxRate: 0.12 },
  '440': { iso3: 'LTU', nameRu: 'Литва', continent: 'Europe', unlockCost: 12_000_000, baseGdpIndex: 1.30, landingFee: 560, taxRate: 0.15 },
  '428': { iso3: 'LVA', nameRu: 'Латвия', continent: 'Europe', unlockCost: 12_000_000, baseGdpIndex: 1.30, landingFee: 560, taxRate: 0.15 },
  '233': { iso3: 'EST', nameRu: 'Эстония', continent: 'Europe', unlockCost: 12_000_000, baseGdpIndex: 1.35, landingFee: 580, taxRate: 0.14 },

  // Asia & Middle East
  '792': { iso3: 'TUR', nameRu: 'Турция', continent: 'Asia', unlockCost: 26_000_000, baseGdpIndex: 2.15, landingFee: 880, taxRate: 0.17 },
  '268': { iso3: 'GEO', nameRu: 'Грузия', continent: 'Asia', unlockCost: 11_000_000, baseGdpIndex: 1.25, landingFee: 460, taxRate: 0.12 },
  '051': { iso3: 'ARM', nameRu: 'Армения', continent: 'Asia', unlockCost: 10_000_000, baseGdpIndex: 1.15, landingFee: 440, taxRate: 0.13 },
  '031': { iso3: 'AZE', nameRu: 'Азербайджан', continent: 'Asia', unlockCost: 14_000_000, baseGdpIndex: 1.50, landingFee: 600, taxRate: 0.15 },
  '398': { iso3: 'KAZ', nameRu: 'Казахстан', continent: 'Asia', unlockCost: 18_000_000, baseGdpIndex: 1.65, landingFee: 680, taxRate: 0.15 },
  '860': { iso3: 'UZB', nameRu: 'Узбекистан', continent: 'Asia', unlockCost: 14_000_000, baseGdpIndex: 1.30, landingFee: 520, taxRate: 0.14 },
  '784': { iso3: 'ARE', nameRu: 'ОАЭ', continent: 'Asia', unlockCost: 34_000_000, baseGdpIndex: 2.80, landingFee: 1250, taxRate: 0.08 },
  '634': { iso3: 'QAT', nameRu: 'Катар', continent: 'Asia', unlockCost: 26_000_000, baseGdpIndex: 2.55, landingFee: 1150, taxRate: 0.09 },
  '682': { iso3: 'SAU', nameRu: 'Саудовская Аравия', mapLabel: 'Сауд. Аравия', continent: 'Asia', unlockCost: 28_000_000, baseGdpIndex: 2.25, landingFee: 980, taxRate: 0.12 },
  '376': { iso3: 'ISR', nameRu: 'Израиль', continent: 'Asia', unlockCost: 22_000_000, baseGdpIndex: 2.20, landingFee: 1040, taxRate: 0.18 },
  '364': { iso3: 'IRN', nameRu: 'Иран', continent: 'Asia', unlockCost: 19_000_000, baseGdpIndex: 1.55, landingFee: 640, taxRate: 0.16 },
  '156': { iso3: 'CHN', nameRu: 'Китай', continent: 'Asia', unlockCost: 58_000_000, baseGdpIndex: 3.10, landingFee: 1180, taxRate: 0.20 },
  '392': { iso3: 'JPN', nameRu: 'Япония', continent: 'Asia', unlockCost: 48_000_000, baseGdpIndex: 2.95, landingFee: 1520, taxRate: 0.22 },
  '410': { iso3: 'KOR', nameRu: 'Южная Корея', mapLabel: 'Корея', continent: 'Asia', unlockCost: 34_000_000, baseGdpIndex: 2.50, landingFee: 1240, taxRate: 0.19 },
  '356': { iso3: 'IND', nameRu: 'Индия', continent: 'Asia', unlockCost: 42_000_000, baseGdpIndex: 2.45, landingFee: 860, taxRate: 0.18 },
  '764': { iso3: 'THA', nameRu: 'Таиланд', continent: 'Asia', unlockCost: 24_000_000, baseGdpIndex: 1.95, landingFee: 780, taxRate: 0.15 },
  '704': { iso3: 'VNM', nameRu: 'Вьетнам', continent: 'Asia', unlockCost: 18_000_000, baseGdpIndex: 1.60, landingFee: 640, taxRate: 0.15 },
  '458': { iso3: 'MYS', nameRu: 'Малайзия', continent: 'Asia', unlockCost: 22_000_000, baseGdpIndex: 1.90, landingFee: 760, taxRate: 0.16 },
  '360': { iso3: 'IDN', nameRu: 'Индонезия', continent: 'Asia', unlockCost: 28_000_000, baseGdpIndex: 1.95, landingFee: 740, taxRate: 0.16 },
  '608': { iso3: 'PHL', nameRu: 'Филиппины', continent: 'Asia', unlockCost: 19_000_000, baseGdpIndex: 1.65, landingFee: 660, taxRate: 0.15 },
  '586': { iso3: 'PAK', nameRu: 'Пакистан', continent: 'Asia', unlockCost: 17_000_000, baseGdpIndex: 1.45, landingFee: 560, taxRate: 0.15 },
  '158': { iso3: 'TWN', nameRu: 'Тайвань', continent: 'Asia', unlockCost: 24_000_000, baseGdpIndex: 2.25, landingFee: 1020, taxRate: 0.17 },

  // North America & Arctic
  '840': { iso3: 'USA', nameRu: 'США', continent: 'North America', unlockCost: 65_000_000, baseGdpIndex: 3.35, landingFee: 1620, taxRate: 0.22 },
  '124': { iso3: 'CAN', nameRu: 'Канада', continent: 'North America', unlockCost: 36_000_000, baseGdpIndex: 2.45, landingFee: 1280, taxRate: 0.20 },
  '304': { iso3: 'GRL', nameRu: 'Гренландия', continent: 'North America', unlockCost: 18_000_000, baseGdpIndex: 1.35, landingFee: 680, taxRate: 0.14, isSnowy: true },
  '484': { iso3: 'MEX', nameRu: 'Мексика', continent: 'North America', unlockCost: 26_000_000, baseGdpIndex: 1.95, landingFee: 820, taxRate: 0.17 },
  '192': { iso3: 'CUB', nameRu: 'Куба', continent: 'North America', unlockCost: 13_000_000, baseGdpIndex: 1.25, landingFee: 520, taxRate: 0.15 },
  '214': { iso3: 'DOM', nameRu: 'Доминикана', continent: 'North America', unlockCost: 14_000_000, baseGdpIndex: 1.40, landingFee: 600, taxRate: 0.14 },
  '591': { iso3: 'PAN', nameRu: 'Панама', continent: 'North America', unlockCost: 16_000_000, baseGdpIndex: 1.75, landingFee: 720, taxRate: 0.12 },

  // South America
  '076': { iso3: 'BRA', nameRu: 'Бразилия', continent: 'South America', unlockCost: 38_000_000, baseGdpIndex: 2.30, landingFee: 960, taxRate: 0.20 },
  '032': { iso3: 'ARG', nameRu: 'Аргентина', continent: 'South America', unlockCost: 22_000_000, baseGdpIndex: 1.80, landingFee: 800, taxRate: 0.19 },
  '152': { iso3: 'CHL', nameRu: 'Чили', continent: 'South America', unlockCost: 19_000_000, baseGdpIndex: 1.75, landingFee: 760, taxRate: 0.17 },
  '170': { iso3: 'COL', nameRu: 'Колумбия', continent: 'South America', unlockCost: 20_000_000, baseGdpIndex: 1.70, landingFee: 700, taxRate: 0.17 },
  '604': { iso3: 'PER', nameRu: 'Перу', continent: 'South America', unlockCost: 17_000_000, baseGdpIndex: 1.55, landingFee: 640, taxRate: 0.16 },
  '862': { iso3: 'VEN', nameRu: 'Венесуэла', continent: 'South America', unlockCost: 16_000_000, baseGdpIndex: 1.45, landingFee: 620, taxRate: 0.18 },

  // Africa
  '818': { iso3: 'EGY', nameRu: 'Египет', continent: 'Africa', unlockCost: 20_000_000, baseGdpIndex: 1.75, landingFee: 680, taxRate: 0.15 },
  '504': { iso3: 'MAR', nameRu: 'Марокко', continent: 'Africa', unlockCost: 17_000_000, baseGdpIndex: 1.60, landingFee: 640, taxRate: 0.15 },
  '012': { iso3: 'DZA', nameRu: 'Алжир', continent: 'Africa', unlockCost: 16_000_000, baseGdpIndex: 1.45, landingFee: 580, taxRate: 0.16 },
  '788': { iso3: 'TUN', nameRu: 'Тунис', continent: 'Africa', unlockCost: 13_000_000, baseGdpIndex: 1.35, landingFee: 540, taxRate: 0.14 },
  '710': { iso3: 'ZAF', nameRu: 'ЮАР', continent: 'Africa', unlockCost: 26_000_000, baseGdpIndex: 2.00, landingFee: 880, taxRate: 0.18 },
  '566': { iso3: 'NGA', nameRu: 'Нигерия', continent: 'Africa', unlockCost: 22_000_000, baseGdpIndex: 1.75, landingFee: 720, taxRate: 0.16 },
  '404': { iso3: 'KEN', nameRu: 'Кения', continent: 'Africa', unlockCost: 16_000_000, baseGdpIndex: 1.50, landingFee: 600, taxRate: 0.15 },
  '231': { iso3: 'ETH', nameRu: 'Эфиопия', continent: 'Africa', unlockCost: 16_000_000, baseGdpIndex: 1.55, landingFee: 580, taxRate: 0.15 },
  '729': { iso3: 'SDN', nameRu: 'Судан', continent: 'Africa', unlockCost: 13_000_000, baseGdpIndex: 1.15, landingFee: 460, taxRate: 0.14 },
  '728': { iso3: 'SSD', nameRu: 'Южный Судан', mapLabel: 'Ю. Судан', continent: 'Africa', unlockCost: 11_000_000, baseGdpIndex: 1.00, landingFee: 400, taxRate: 0.12 },

  // Oceania
  '036': { iso3: 'AUS', nameRu: 'Австралия', continent: 'Oceania', unlockCost: 38_000_000, baseGdpIndex: 2.65, landingFee: 1380, taxRate: 0.21 },
  '554': { iso3: 'NZL', nameRu: 'Новая Зеландия', mapLabel: 'Н. Зеландия', continent: 'Oceania', unlockCost: 21_000_000, baseGdpIndex: 1.95, landingFee: 980, taxRate: 0.18 },

  // Antarctica (largest & most expensive territory)
  '010': { iso3: 'ATA', nameRu: 'Антарктида', continent: 'Antarctica', unlockCost: 160_000_000, baseGdpIndex: 1.85, landingFee: 2400, taxRate: 0.04, isSnowy: true },
};

const EXTRA_RU_NAMES_BY_EN: Record<string, { nameRu: string; iso3?: string }> = {
  Afghanistan: { nameRu: 'Афганистан', iso3: 'AFG' },
  Albania: { nameRu: 'Албания', iso3: 'ALB' },
  Andorra: { nameRu: 'Андорра', iso3: 'AND' },
  Angola: { nameRu: 'Ангола', iso3: 'AGO' },
  'Ashmore and Cartier Is.': { nameRu: 'О-ва Ашмор и Картье', iso3: 'ATC' },
  Bahamas: { nameRu: 'Багамы', iso3: 'BHS' },
  Bahrain: { nameRu: 'Бахрейн', iso3: 'BHR' },
  Bangladesh: { nameRu: 'Бангладеш', iso3: 'BGD' },
  Barbados: { nameRu: 'Барбадос', iso3: 'BRB' },
  Belize: { nameRu: 'Белиз', iso3: 'BLZ' },
  Benin: { nameRu: 'Бенин', iso3: 'BEN' },
  Bhutan: { nameRu: 'Бутан', iso3: 'BTN' },
  Bolivia: { nameRu: 'Боливия', iso3: 'BOL' },
  'Bosnia and Herz.': { nameRu: 'Босния и Герцеговина', iso3: 'BIH' },
  Botswana: { nameRu: 'Ботсвана', iso3: 'BWA' },
  Brunei: { nameRu: 'Бруней', iso3: 'BRN' },
  'Burkina Faso': { nameRu: 'Буркина-Фасо', iso3: 'BFA' },
  Burundi: { nameRu: 'Бурунди', iso3: 'BDI' },
  Cambodia: { nameRu: 'Камбоджа', iso3: 'KHM' },
  Cameroon: { nameRu: 'Камерун', iso3: 'CMR' },
  'Cabo Verde': { nameRu: 'Кабо-Верде', iso3: 'CPV' },
  'Central African Rep.': { nameRu: 'ЦАР', iso3: 'CAF' },
  Chad: { nameRu: 'Чад', iso3: 'TCD' },
  Comoros: { nameRu: 'Коморы', iso3: 'COM' },
  Congo: { nameRu: 'Конго', iso3: 'COG' },
  'Costa Rica': { nameRu: 'Коста-Рика', iso3: 'CRI' },
  "Côte d'Ivoire": { nameRu: 'Кот-д’Ивуар', iso3: 'CIV' },
  Cyprus: { nameRu: 'Кипр', iso3: 'CYP' },
  'Dem. Rep. Congo': { nameRu: 'ДР Конго', iso3: 'COD' },
  Djibouti: { nameRu: 'Джибути', iso3: 'DJI' },
  Ecuador: { nameRu: 'Эквадор', iso3: 'ECU' },
  'El Salvador': { nameRu: 'Сальвадор', iso3: 'SLV' },
  'Eq. Guinea': { nameRu: 'Экваториальная Гвинея', iso3: 'GNQ' },
  Eritrea: { nameRu: 'Эритрея', iso3: 'ERI' },
  eSwatini: { nameRu: 'Эсватини', iso3: 'SWZ' },
  'Falkland Is.': { nameRu: 'Фолклендские о-ва', iso3: 'FLK' },
  Fiji: { nameRu: 'Фиджи', iso3: 'FJI' },
  'Fr. Polynesia': { nameRu: 'Фр. Полинезия', iso3: 'PYF' },
  Gabon: { nameRu: 'Габон', iso3: 'GAB' },
  Gambia: { nameRu: 'Гамбия', iso3: 'GMB' },
  Ghana: { nameRu: 'Гана', iso3: 'GHA' },
  Greenland: { nameRu: 'Гренландия', iso3: 'GRL' },
  Guatemala: { nameRu: 'Гватемала', iso3: 'GTM' },
  Guinea: { nameRu: 'Гвинея', iso3: 'GIN' },
  'Guinea-Bissau': { nameRu: 'Гвинея-Бисау', iso3: 'GNB' },
  Guyana: { nameRu: 'Гайана', iso3: 'GUY' },
  Haiti: { nameRu: 'Гаити', iso3: 'HTI' },
  Honduras: { nameRu: 'Гондурас', iso3: 'HND' },
  'Hong Kong': { nameRu: 'Гонконг', iso3: 'HKG' },
  Iraq: { nameRu: 'Ирак', iso3: 'IRQ' },
  Jamaica: { nameRu: 'Ямайка', iso3: 'JAM' },
  Jordan: { nameRu: 'Иордания', iso3: 'JOR' },
  Kosovo: { nameRu: 'Косово', iso3: 'XKX' },
  Kuwait: { nameRu: 'Кувейт', iso3: 'KWT' },
  Kyrgyzstan: { nameRu: 'Киргизия', iso3: 'KGZ' },
  Laos: { nameRu: 'Лаос', iso3: 'LAO' },
  Lebanon: { nameRu: 'Ливан', iso3: 'LBN' },
  Lesotho: { nameRu: 'Лесото', iso3: 'LSO' },
  Liberia: { nameRu: 'Либерия', iso3: 'LBR' },
  Libya: { nameRu: 'Ливия', iso3: 'LBY' },
  Luxembourg: { nameRu: 'Люксембург', iso3: 'LUX' },
  Macedonia: { nameRu: 'Македония', iso3: 'MKD' },
  Madagascar: { nameRu: 'Мадагаскар', iso3: 'MDG' },
  Malawi: { nameRu: 'Малави', iso3: 'MWI' },
  Mali: { nameRu: 'Мали', iso3: 'MLI' },
  Malta: { nameRu: 'Мальта', iso3: 'MLT' },
  Mauritania: { nameRu: 'Мавритания', iso3: 'MRT' },
  Mauritius: { nameRu: 'Маврикий', iso3: 'MUS' },
  Mongolia: { nameRu: 'Монголия', iso3: 'MNG' },
  Montenegro: { nameRu: 'Черногория', iso3: 'MNE' },
  Mozambique: { nameRu: 'Мозамбик', iso3: 'MOZ' },
  Myanmar: { nameRu: 'Мьянма', iso3: 'MMR' },
  'N. Cyprus': { nameRu: 'Северный Кипр', iso3: 'NCY' },
  Namibia: { nameRu: 'Намибия', iso3: 'NAM' },
  Nepal: { nameRu: 'Непал', iso3: 'NPL' },
  'New Caledonia': { nameRu: 'Новая Каледония', iso3: 'NCL' },
  Nicaragua: { nameRu: 'Никарагуа', iso3: 'NIC' },
  Niger: { nameRu: 'Нигер', iso3: 'NER' },
  'North Korea': { nameRu: 'КНДР', iso3: 'PRK' },
  Oman: { nameRu: 'Оман', iso3: 'OMN' },
  Palestine: { nameRu: 'Палестина', iso3: 'PSE' },
  'Papua New Guinea': { nameRu: 'Папуа — Новая Гвинея', iso3: 'PNG' },
  Paraguay: { nameRu: 'Парагвай', iso3: 'PRY' },
  'Puerto Rico': { nameRu: 'Пуэрто-Рико', iso3: 'PRI' },
  Rwanda: { nameRu: 'Руанда', iso3: 'RWA' },
  Senegal: { nameRu: 'Сенегал', iso3: 'SEN' },
  'Sierra Leone': { nameRu: 'Сьерра-Леоне', iso3: 'SLE' },
  Singapore: { nameRu: 'Сингапур', iso3: 'SGP' },
  Slovakia: { nameRu: 'Словакия', iso3: 'SVK' },
  Slovenia: { nameRu: 'Словения', iso3: 'SVN' },
  'Solomon Is.': { nameRu: 'Соломоновы Острова', iso3: 'SLB' },
  Somalia: { nameRu: 'Сомали', iso3: 'SOM' },
  Somaliland: { nameRu: 'Сомалиленд', iso3: 'SML' },
  'Sri Lanka': { nameRu: 'Шри-Ланка', iso3: 'LKA' },
  Suriname: { nameRu: 'Суринам', iso3: 'SUR' },
  Syria: { nameRu: 'Сирия', iso3: 'SYR' },
  Tajikistan: { nameRu: 'Таджикистан', iso3: 'TJK' },
  Tanzania: { nameRu: 'Танзания', iso3: 'TZA' },
  'Timor-Leste': { nameRu: 'Восточный Тимор', iso3: 'TLS' },
  Togo: { nameRu: 'Того', iso3: 'TGO' },
  'Trinidad and Tobago': { nameRu: 'Тринидад и Тобаго', iso3: 'TTO' },
  Turkmenistan: { nameRu: 'Туркменистан', iso3: 'TKM' },
  Uganda: { nameRu: 'Уганда', iso3: 'UGA' },
  Uruguay: { nameRu: 'Уругвай', iso3: 'URY' },
  Vanuatu: { nameRu: 'Вануату', iso3: 'VUT' },
  'W. Sahara': { nameRu: 'Западная Сахара', iso3: 'ESH' },
  Yemen: { nameRu: 'Йемен', iso3: 'YEM' },
  Zambia: { nameRu: 'Замбия', iso3: 'ZMB' },
  Zimbabwe: { nameRu: 'Зимбабве', iso3: 'ZWE' },
};

interface SeedCity {
  iata: string;
  nameRu: string;
  isoNum: string;
  lat: number;
  lon: number;
  popM: number;
  role: 'capital' | 'business' | 'resort' | 'regional';
}

const SEED_CITIES: SeedCity[] = [
  // Independent Crimea (June 2013 Sovereign State)
  { iata: 'SIP', nameRu: 'Симферополь', isoNum: 'CRM', lat: 45.05, lon: 33.97, popM: 1.6, role: 'capital' },
  { iata: 'UKS', nameRu: 'Севастополь', isoNum: 'CRM', lat: 44.61, lon: 33.52, popM: 1.1, role: 'resort' },
  { iata: 'KHC', nameRu: 'Керчь', isoNum: 'CRM', lat: 45.36, lon: 36.47, popM: 0.7, role: 'regional' },

  // Ukraine (without Crimea)
  { iata: 'KBP', nameRu: 'Киев', isoNum: '804', lat: 50.45, lon: 30.52, popM: 3.4, role: 'capital' },
  { iata: 'ODS', nameRu: 'Одесса', isoNum: '804', lat: 46.48, lon: 30.72, popM: 1.3, role: 'business' },
  { iata: 'LWO', nameRu: 'Львов', isoNum: '804', lat: 49.84, lon: 24.03, popM: 1.0, role: 'regional' },
  { iata: 'HRK', nameRu: 'Харьков', isoNum: '804', lat: 50.00, lon: 36.23, popM: 1.6, role: 'business' },
  { iata: 'DNK', nameRu: 'Днепр', isoNum: '804', lat: 48.36, lon: 35.10, popM: 1.0, role: 'regional' },

  // Russia
  { iata: 'SVO', nameRu: 'Москва', isoNum: '643', lat: 55.75, lon: 37.62, popM: 12.5, role: 'capital' },
  { iata: 'LED', nameRu: 'Санкт-Петербург', isoNum: '643', lat: 59.93, lon: 30.33, popM: 5.4, role: 'business' },
  { iata: 'AER', nameRu: 'Сочи', isoNum: '643', lat: 43.58, lon: 39.72, popM: 1.2, role: 'resort' },
  { iata: 'KRR', nameRu: 'Краснодар', isoNum: '643', lat: 45.03, lon: 39.17, popM: 1.0, role: 'regional' },
  { iata: 'MRV', nameRu: 'Мин. Воды', isoNum: '643', lat: 44.22, lon: 43.08, popM: 0.7, role: 'resort' },
  { iata: 'KGD', nameRu: 'Калининград', isoNum: '643', lat: 54.89, lon: 20.59, popM: 0.6, role: 'regional' },
  { iata: 'MMK', nameRu: 'Мурманск', isoNum: '643', lat: 68.78, lon: 32.75, popM: 0.4, role: 'regional' },
  { iata: 'KZN', nameRu: 'Казань', isoNum: '643', lat: 55.79, lon: 49.12, popM: 1.4, role: 'regional' },
  { iata: 'UFA', nameRu: 'Уфа', isoNum: '643', lat: 54.56, lon: 55.87, popM: 1.1, role: 'regional' },
  { iata: 'SVX', nameRu: 'Екатеринбург', isoNum: '643', lat: 56.83, lon: 60.60, popM: 1.7, role: 'business' },
  { iata: 'OVB', nameRu: 'Новосибирск', isoNum: '643', lat: 55.01, lon: 82.93, popM: 1.8, role: 'business' },
  { iata: 'KJA', nameRu: 'Красноярск', isoNum: '643', lat: 56.17, lon: 92.49, popM: 1.1, role: 'regional' },
  { iata: 'IKT', nameRu: 'Иркутск', isoNum: '643', lat: 52.27, lon: 104.39, popM: 0.8, role: 'regional' },
  { iata: 'YKS', nameRu: 'Якутск', isoNum: '643', lat: 62.09, lon: 129.77, popM: 0.4, role: 'regional' },
  { iata: 'KHV', nameRu: 'Хабаровск', isoNum: '643', lat: 48.52, lon: 135.19, popM: 0.7, role: 'regional' },
  { iata: 'VVO', nameRu: 'Владивосток', isoNum: '643', lat: 43.11, lon: 131.88, popM: 1.1, role: 'regional' },
  { iata: 'PKC', nameRu: 'Петропавловск-Камч.', isoNum: '643', lat: 53.17, lon: 158.45, popM: 0.35, role: 'regional' },

  // Europe
  { iata: 'MSQ', nameRu: 'Минск', isoNum: '112', lat: 53.90, lon: 27.56, popM: 2.0, role: 'capital' },
  { iata: 'WAW', nameRu: 'Варшава', isoNum: '616', lat: 52.23, lon: 21.01, popM: 2.3, role: 'capital' },
  { iata: 'KRK', nameRu: 'Краков', isoNum: '616', lat: 50.06, lon: 19.94, popM: 1.0, role: 'regional' },
  { iata: 'GDN', nameRu: 'Гданьск', isoNum: '616', lat: 54.38, lon: 18.47, popM: 0.7, role: 'regional' },
  { iata: 'WRO', nameRu: 'Вроцлав', isoNum: '616', lat: 51.10, lon: 16.89, popM: 0.7, role: 'regional' },
  { iata: 'FRA', nameRu: 'Франкфурт', isoNum: '276', lat: 50.11, lon: 8.68, popM: 3.8, role: 'business' },
  { iata: 'BER', nameRu: 'Берлин', isoNum: '276', lat: 52.52, lon: 13.40, popM: 4.1, role: 'capital' },
  { iata: 'MUC', nameRu: 'Мюнхен', isoNum: '276', lat: 48.14, lon: 11.58, popM: 2.6, role: 'business' },
  { iata: 'HAM', nameRu: 'Гамбург', isoNum: '276', lat: 53.63, lon: 9.99, popM: 1.8, role: 'regional' },
  { iata: 'CGN', nameRu: 'Кёльн', isoNum: '276', lat: 50.87, lon: 7.14, popM: 1.1, role: 'regional' },
  { iata: 'CDG', nameRu: 'Париж', isoNum: '250', lat: 48.85, lon: 2.35, popM: 10.5, role: 'capital' },
  { iata: 'NCE', nameRu: 'Ницца', isoNum: '250', lat: 43.71, lon: 7.26, popM: 1.1, role: 'resort' },
  { iata: 'TLS', nameRu: 'Тулуза', isoNum: '250', lat: 43.63, lon: 1.36, popM: 0.9, role: 'regional' },
  { iata: 'MRS', nameRu: 'Марсель', isoNum: '250', lat: 43.44, lon: 5.22, popM: 1.0, role: 'regional' },
  { iata: 'LHR', nameRu: 'Лондон', isoNum: '826', lat: 51.50, lon: -0.12, popM: 10.8, role: 'capital' },
  { iata: 'MAN', nameRu: 'Манчестер', isoNum: '826', lat: 53.48, lon: -2.24, popM: 2.7, role: 'business' },
  { iata: 'EDI', nameRu: 'Эдинбург', isoNum: '826', lat: 55.95, lon: -3.37, popM: 0.8, role: 'regional' },
  { iata: 'BFS', nameRu: 'Белфаст', isoNum: '826', lat: 54.66, lon: -6.22, popM: 0.6, role: 'regional' },
  { iata: 'FCO', nameRu: 'Рим', isoNum: '380', lat: 41.90, lon: 12.49, popM: 4.2, role: 'capital' },
  { iata: 'MXP', nameRu: 'Милан', isoNum: '380', lat: 45.46, lon: 9.19, popM: 3.4, role: 'business' },
  { iata: 'VCE', nameRu: 'Венеция', isoNum: '380', lat: 45.50, lon: 12.35, popM: 0.8, role: 'resort' },
  { iata: 'NAP', nameRu: 'Неаполь', isoNum: '380', lat: 40.88, lon: 14.29, popM: 1.2, role: 'regional' },
  { iata: 'CTA', nameRu: 'Катания', isoNum: '380', lat: 37.47, lon: 15.07, popM: 0.6, role: 'resort' },
  { iata: 'MAD', nameRu: 'Мадрид', isoNum: '724', lat: 40.41, lon: -3.70, popM: 6.1, role: 'capital' },
  { iata: 'BCN', nameRu: 'Барселона', isoNum: '724', lat: 41.38, lon: 2.17, popM: 4.6, role: 'resort' },
  { iata: 'PMI', nameRu: 'Пальма-де-Майорка', isoNum: '724', lat: 39.55, lon: 2.74, popM: 0.6, role: 'resort' },
  { iata: 'SVQ', nameRu: 'Севилья', isoNum: '724', lat: 37.42, lon: -5.89, popM: 0.8, role: 'regional' },
  { iata: 'TFS', nameRu: 'Тенерифе', isoNum: '724', lat: 28.04, lon: -16.57, popM: 0.5, role: 'resort' },
  { iata: 'LIS', nameRu: 'Лиссабон', isoNum: '620', lat: 38.72, lon: -9.14, popM: 2.8, role: 'capital' },
  { iata: 'OPO', nameRu: 'Порту', isoNum: '620', lat: 41.24, lon: -8.68, popM: 0.9, role: 'regional' },
  { iata: 'FAO', nameRu: 'Фару', isoNum: '620', lat: 37.01, lon: -7.97, popM: 0.4, role: 'resort' },
  { iata: 'AMS', nameRu: 'Амстердам', isoNum: '528', lat: 52.37, lon: 4.89, popM: 2.5, role: 'business' },
  { iata: 'BRU', nameRu: 'Брюссель', isoNum: '056', lat: 50.85, lon: 4.35, popM: 2.1, role: 'capital' },
  { iata: 'ZRH', nameRu: 'Цюрих', isoNum: '756', lat: 47.37, lon: 8.54, popM: 1.7, role: 'business' },
  { iata: 'GVA', nameRu: 'Женева', isoNum: '756', lat: 46.23, lon: 6.11, popM: 0.7, role: 'regional' },
  { iata: 'VIE', nameRu: 'Вена', isoNum: '040', lat: 48.20, lon: 16.37, popM: 2.2, role: 'capital' },
  { iata: 'INN', nameRu: 'Инсбрук', isoNum: '040', lat: 47.26, lon: 11.34, popM: 0.35, role: 'resort' },
  { iata: 'PRG', nameRu: 'Прага', isoNum: '203', lat: 50.07, lon: 14.43, popM: 1.7, role: 'capital' },
  { iata: 'BUD', nameRu: 'Будапешт', isoNum: '348', lat: 47.49, lon: 19.04, popM: 2.1, role: 'capital' },
  { iata: 'OTP', nameRu: 'Бухарест', isoNum: '642', lat: 44.42, lon: 26.10, popM: 2.2, role: 'capital' },
  { iata: 'CLJ', nameRu: 'Клуж-Напока', isoNum: '642', lat: 46.78, lon: 23.69, popM: 0.5, role: 'regional' },
  { iata: 'SOF', nameRu: 'София', isoNum: '100', lat: 42.69, lon: 23.32, popM: 1.4, role: 'capital' },
  { iata: 'VAR', nameRu: 'Варна', isoNum: '100', lat: 43.23, lon: 27.83, popM: 0.5, role: 'resort' },
  { iata: 'ATH', nameRu: 'Афины', isoNum: '300', lat: 37.98, lon: 23.72, popM: 3.5, role: 'capital' },
  { iata: 'SKG', nameRu: 'Салоники', isoNum: '300', lat: 40.52, lon: 22.97, popM: 0.9, role: 'regional' },
  { iata: 'HER', nameRu: 'Ираклион', isoNum: '300', lat: 35.34, lon: 25.18, popM: 0.4, role: 'resort' },
  { iata: 'ARN', nameRu: 'Стокгольм', isoNum: '752', lat: 59.33, lon: 18.06, popM: 2.1, role: 'capital' },
  { iata: 'GOT', nameRu: 'Гётеборг', isoNum: '752', lat: 57.66, lon: 12.28, popM: 0.7, role: 'regional' },
  { iata: 'OSL', nameRu: 'Осло', isoNum: '578', lat: 59.91, lon: 10.75, popM: 1.3, role: 'capital' },
  { iata: 'BGO', nameRu: 'Берген', isoNum: '578', lat: 60.29, lon: 5.22, popM: 0.45, role: 'regional' },
  { iata: 'TOS', nameRu: 'Тромсё', isoNum: '578', lat: 69.68, lon: 18.92, popM: 0.25, role: 'regional' },
  { iata: 'HEL', nameRu: 'Хельсинки', isoNum: '246', lat: 60.17, lon: 24.94, popM: 1.4, role: 'capital' },
  { iata: 'RVN', nameRu: 'Рованиеми', isoNum: '246', lat: 66.56, lon: 25.83, popM: 0.25, role: 'resort' },
  { iata: 'CPH', nameRu: 'Копенгаген', isoNum: '208', lat: 55.67, lon: 12.56, popM: 1.8, role: 'capital' },
  { iata: 'BLL', nameRu: 'Биллунн', isoNum: '208', lat: 55.74, lon: 9.15, popM: 0.35, role: 'regional' },
  { iata: 'KEF', nameRu: 'Рейкьявик', isoNum: '352', lat: 64.14, lon: -21.94, popM: 0.6, role: 'capital' },
  { iata: 'DUB', nameRu: 'Дублин', isoNum: '372', lat: 53.35, lon: -6.26, popM: 1.6, role: 'capital' },
  { iata: 'SNN', nameRu: 'Шаннон', isoNum: '372', lat: 52.70, lon: -8.92, popM: 0.35, role: 'regional' },
  { iata: 'BEG', nameRu: 'Белград', isoNum: '688', lat: 44.81, lon: 20.46, popM: 1.7, role: 'capital' },
  { iata: 'ZAG', nameRu: 'Загреб', isoNum: '191', lat: 45.81, lon: 15.98, popM: 1.1, role: 'capital' },
  { iata: 'SPU', nameRu: 'Сплит', isoNum: '191', lat: 43.54, lon: 16.30, popM: 0.4, role: 'resort' },
  { iata: 'KIV', nameRu: 'Кишинёв', isoNum: '498', lat: 47.01, lon: 28.86, popM: 0.9, role: 'capital' },
  { iata: 'VNO', nameRu: 'Вильнюс', isoNum: '440', lat: 54.68, lon: 25.27, popM: 0.8, role: 'capital' },
  { iata: 'RIX', nameRu: 'Рига', isoNum: '428', lat: 56.95, lon: 24.10, popM: 0.9, role: 'capital' },
  { iata: 'TLL', nameRu: 'Таллин', isoNum: '233', lat: 59.43, lon: 24.75, popM: 0.7, role: 'capital' },
  { iata: 'BTS', nameRu: 'Братислава', isoNum: '703', lat: 48.17, lon: 17.21, popM: 0.6, role: 'capital' },
  { iata: 'LJU', nameRu: 'Любляна', isoNum: '705', lat: 46.22, lon: 14.46, popM: 0.45, role: 'capital' },
  { iata: 'SJJ', nameRu: 'Сараево', isoNum: '070', lat: 43.82, lon: 18.33, popM: 0.5, role: 'capital' },
  { iata: 'TGD', nameRu: 'Подгорица', isoNum: '499', lat: 42.36, lon: 19.25, popM: 0.35, role: 'capital' },
  { iata: 'TIA', nameRu: 'Тирана', isoNum: '008', lat: 41.41, lon: 19.72, popM: 0.7, role: 'capital' },
  { iata: 'LCA', nameRu: 'Ларнака', isoNum: '196', lat: 34.88, lon: 33.62, popM: 0.45, role: 'resort' },

  // Asia & Middle East
  { iata: 'IST', nameRu: 'Стамбул', isoNum: '792', lat: 41.01, lon: 28.97, popM: 13.8, role: 'business' },
  { iata: 'ESB', nameRu: 'Анкара', isoNum: '792', lat: 39.93, lon: 32.85, popM: 4.8, role: 'capital' },
  { iata: 'AYT', nameRu: 'Анталья', isoNum: '792', lat: 36.89, lon: 30.71, popM: 1.8, role: 'resort' },
  { iata: 'ADB', nameRu: 'Измир', isoNum: '792', lat: 38.29, lon: 27.16, popM: 1.4, role: 'regional' },
  { iata: 'TZX', nameRu: 'Трабзон', isoNum: '792', lat: 40.99, lon: 39.79, popM: 0.6, role: 'regional' },
  { iata: 'TBS', nameRu: 'Тбилиси', isoNum: '268', lat: 41.71, lon: 44.82, popM: 1.3, role: 'capital' },
  { iata: 'BUS', nameRu: 'Батуми', isoNum: '268', lat: 41.61, lon: 41.60, popM: 0.35, role: 'resort' },
  { iata: 'EVN', nameRu: 'Ереван', isoNum: '051', lat: 40.18, lon: 44.51, popM: 1.2, role: 'capital' },
  { iata: 'GYD', nameRu: 'Баку', isoNum: '031', lat: 40.41, lon: 49.86, popM: 2.3, role: 'capital' },
  { iata: 'ALA', nameRu: 'Алматы', isoNum: '398', lat: 43.23, lon: 76.89, popM: 2.0, role: 'business' },
  { iata: 'TSE', nameRu: 'Астана', isoNum: '398', lat: 51.16, lon: 71.47, popM: 1.1, role: 'capital' },
  { iata: 'AKX', nameRu: 'Актобе', isoNum: '398', lat: 50.25, lon: 57.21, popM: 0.5, role: 'regional' },
  { iata: 'TAS', nameRu: 'Ташкент', isoNum: '860', lat: 41.29, lon: 69.24, popM: 2.6, role: 'capital' },
  { iata: 'SKD', nameRu: 'Самарканд', isoNum: '860', lat: 39.70, lon: 66.98, popM: 0.6, role: 'regional' },
  { iata: 'FRU', nameRu: 'Бишкек', isoNum: '417', lat: 43.06, lon: 74.48, popM: 1.0, role: 'capital' },
  { iata: 'DYU', nameRu: 'Душанбе', isoNum: '762', lat: 38.54, lon: 68.82, popM: 0.8, role: 'capital' },
  { iata: 'ASB', nameRu: 'Ашхабад', isoNum: '795', lat: 37.99, lon: 58.36, popM: 0.9, role: 'capital' },
  { iata: 'ULN', nameRu: 'Улан-Батор', isoNum: '496', lat: 47.84, lon: 106.77, popM: 1.3, role: 'capital' },
  { iata: 'DXB', nameRu: 'Дубай', isoNum: '784', lat: 25.25, lon: 55.36, popM: 3.4, role: 'business' },
  { iata: 'AUH', nameRu: 'Абу-Даби', isoNum: '784', lat: 24.43, lon: 54.65, popM: 1.5, role: 'regional' },
  { iata: 'DOH', nameRu: 'Доха', isoNum: '634', lat: 25.28, lon: 51.53, popM: 2.1, role: 'business' },
  { iata: 'MCT', nameRu: 'Маскат', isoNum: '512', lat: 23.59, lon: 58.28, popM: 1.2, role: 'capital' },
  { iata: 'KWI', nameRu: 'Эль-Кувейт', isoNum: '414', lat: 29.23, lon: 47.97, popM: 2.2, role: 'capital' },
  { iata: 'AMM', nameRu: 'Амман', isoNum: '400', lat: 31.72, lon: 35.99, popM: 2.0, role: 'capital' },
  { iata: 'BEY', nameRu: 'Бейрут', isoNum: '422', lat: 33.82, lon: 35.49, popM: 1.5, role: 'capital' },
  { iata: 'BGW', nameRu: 'Багдад', isoNum: '368', lat: 33.26, lon: 44.23, popM: 6.5, role: 'capital' },
  { iata: 'RUH', nameRu: 'Эр-Рияд', isoNum: '682', lat: 24.71, lon: 46.67, popM: 6.2, role: 'capital' },
  { iata: 'JED', nameRu: 'Джидда', isoNum: '682', lat: 21.48, lon: 39.19, popM: 4.1, role: 'business' },
  { iata: 'MED', nameRu: 'Медина', isoNum: '682', lat: 24.55, lon: 39.71, popM: 1.3, role: 'regional' },
  { iata: 'TLV', nameRu: 'Тель-Авив', isoNum: '376', lat: 32.08, lon: 34.78, popM: 3.6, role: 'business' },
  { iata: 'IKA', nameRu: 'Тегеран', isoNum: '364', lat: 35.69, lon: 51.39, popM: 8.6, role: 'capital' },
  { iata: 'MHD', nameRu: 'Мешхед', isoNum: '364', lat: 36.24, lon: 59.64, popM: 1.9, role: 'regional' },
  { iata: 'SYZ', nameRu: 'Шираз', isoNum: '364', lat: 29.54, lon: 52.59, popM: 1.2, role: 'regional' },
  { iata: 'KBL', nameRu: 'Кабул', isoNum: '004', lat: 34.57, lon: 69.21, popM: 3.5, role: 'capital' },
  { iata: 'PEK', nameRu: 'Пекин', isoNum: '156', lat: 39.90, lon: 116.40, popM: 19.5, role: 'capital' },
  { iata: 'PVG', nameRu: 'Шанхай', isoNum: '156', lat: 31.23, lon: 121.47, popM: 22.0, role: 'business' },
  { iata: 'CAN', nameRu: 'Гуанчжоу', isoNum: '156', lat: 23.13, lon: 113.26, popM: 13.5, role: 'business' },
  { iata: 'CTU', nameRu: 'Чэнду', isoNum: '156', lat: 30.57, lon: 104.06, popM: 11.0, role: 'regional' },
  { iata: 'URC', nameRu: 'Урумчи', isoNum: '156', lat: 43.91, lon: 87.47, popM: 2.5, role: 'regional' },
  { iata: 'KMG', nameRu: 'Куньмин', isoNum: '156', lat: 25.10, lon: 102.93, popM: 3.2, role: 'regional' },
  { iata: 'HRB', nameRu: 'Харбин', isoNum: '156', lat: 45.62, lon: 126.25, popM: 3.0, role: 'regional' },
  { iata: 'SYX', nameRu: 'Санья', isoNum: '156', lat: 18.30, lon: 109.41, popM: 0.7, role: 'resort' },
  { iata: 'HND', nameRu: 'Токио', isoNum: '392', lat: 35.68, lon: 139.69, popM: 28.0, role: 'capital' },
  { iata: 'KIX', nameRu: 'Осака', isoNum: '392', lat: 34.69, lon: 135.50, popM: 12.5, role: 'business' },
  { iata: 'CTS', nameRu: 'Саппоро', isoNum: '392', lat: 42.78, lon: 141.69, popM: 1.6, role: 'regional' },
  { iata: 'FUK', nameRu: 'Фукуока', isoNum: '392', lat: 33.59, lon: 130.45, popM: 1.5, role: 'regional' },
  { iata: 'OKA', nameRu: 'Окинава', isoNum: '392', lat: 26.20, lon: 127.65, popM: 0.7, role: 'resort' },
  { iata: 'ICN', nameRu: 'Сеул', isoNum: '410', lat: 37.56, lon: 126.97, popM: 16.5, role: 'capital' },
  { iata: 'PUS', nameRu: 'Пусан', isoNum: '410', lat: 35.18, lon: 128.94, popM: 2.2, role: 'regional' },
  { iata: 'CJU', nameRu: 'Чеджу', isoNum: '410', lat: 33.51, lon: 126.49, popM: 0.6, role: 'resort' },
  { iata: 'DEL', nameRu: 'Нью-Дели', isoNum: '356', lat: 28.61, lon: 77.20, popM: 21.0, role: 'capital' },
  { iata: 'BOM', nameRu: 'Мумбаи', isoNum: '356', lat: 19.07, lon: 72.87, popM: 18.5, role: 'business' },
  { iata: 'BLR', nameRu: 'Бангалор', isoNum: '356', lat: 12.97, lon: 77.59, popM: 9.8, role: 'business' },
  { iata: 'CCU', nameRu: 'Калькутта', isoNum: '356', lat: 22.65, lon: 88.45, popM: 6.5, role: 'regional' },
  { iata: 'GOI', nameRu: 'Гоа', isoNum: '356', lat: 15.38, lon: 73.83, popM: 0.8, role: 'resort' },
  { iata: 'BKK', nameRu: 'Бангкок', isoNum: '764', lat: 13.75, lon: 100.50, popM: 10.2, role: 'capital' },
  { iata: 'HKT', nameRu: 'Пхукет', isoNum: '764', lat: 8.11, lon: 98.32, popM: 0.7, role: 'resort' },
  { iata: 'CNX', nameRu: 'Чиангмай', isoNum: '764', lat: 18.77, lon: 98.96, popM: 0.8, role: 'regional' },
  { iata: 'SGN', nameRu: 'Хошимин', isoNum: '704', lat: 10.82, lon: 106.63, popM: 8.4, role: 'business' },
  { iata: 'HAN', nameRu: 'Ханой', isoNum: '704', lat: 21.22, lon: 105.81, popM: 5.5, role: 'capital' },
  { iata: 'DAD', nameRu: 'Дананг', isoNum: '704', lat: 16.04, lon: 108.20, popM: 0.9, role: 'resort' },
  { iata: 'KUL', nameRu: 'Куала-Лумпур', isoNum: '458', lat: 3.13, lon: 101.68, popM: 6.5, role: 'capital' },
  { iata: 'BKI', nameRu: 'Кота-Кинабалу', isoNum: '458', lat: 5.94, lon: 116.05, popM: 0.6, role: 'regional' },
  { iata: 'CGK', nameRu: 'Джакарта', isoNum: '360', lat: -6.20, lon: 106.84, popM: 14.5, role: 'capital' },
  { iata: 'DPS', nameRu: 'Денпасар (Бали)', isoNum: '360', lat: -8.75, lon: 115.17, popM: 1.1, role: 'resort' },
  { iata: 'SUB', nameRu: 'Сурабая', isoNum: '360', lat: -7.38, lon: 112.79, popM: 2.2, role: 'regional' },
  { iata: 'MNL', nameRu: 'Манила', isoNum: '608', lat: 14.59, lon: 120.98, popM: 12.8, role: 'capital' },
  { iata: 'CEB', nameRu: 'Себу', isoNum: '608', lat: 10.31, lon: 123.98, popM: 1.4, role: 'resort' },
  { iata: 'KHI', nameRu: 'Карачи', isoNum: '586', lat: 24.86, lon: 67.01, popM: 14.0, role: 'business' },
  { iata: 'LHE', nameRu: 'Лахор', isoNum: '586', lat: 31.52, lon: 74.40, popM: 6.2, role: 'regional' },
  { iata: 'TPE', nameRu: 'Тайбэй', isoNum: '158', lat: 25.03, lon: 121.56, popM: 7.0, role: 'capital' },
  { iata: 'KTM', nameRu: 'Катманду', isoNum: '524', lat: 27.70, lon: 85.36, popM: 1.4, role: 'capital' },
  { iata: 'DAC', nameRu: 'Дакка', isoNum: '050', lat: 23.84, lon: 90.40, popM: 12.0, role: 'capital' },
  { iata: 'CMB', nameRu: 'Коломбо', isoNum: '144', lat: 7.18, lon: 79.88, popM: 1.8, role: 'capital' },
  { iata: 'RGN', nameRu: 'Янгон', isoNum: '104', lat: 16.91, lon: 96.13, popM: 4.5, role: 'business' },
  { iata: 'PNH', nameRu: 'Пномпень', isoNum: '116', lat: 11.55, lon: 104.84, popM: 1.5, role: 'capital' },
  { iata: 'VTE', nameRu: 'Вьентьян', isoNum: '418', lat: 17.99, lon: 102.56, popM: 0.8, role: 'capital' },

  // North America
  { iata: 'JFK', nameRu: 'Нью-Йорк', isoNum: '840', lat: 40.71, lon: -74.00, popM: 19.5, role: 'business' },
  { iata: 'LAX', nameRu: 'Лос-Анджелес', isoNum: '840', lat: 34.05, lon: -118.24, popM: 13.2, role: 'business' },
  { iata: 'ORD', nameRu: 'Чикаго', isoNum: '840', lat: 41.87, lon: -87.62, popM: 9.5, role: 'business' },
  { iata: 'ATL', nameRu: 'Атланта', isoNum: '840', lat: 33.74, lon: -84.38, popM: 6.2, role: 'business' },
  { iata: 'MIA', nameRu: 'Майами', isoNum: '840', lat: 25.76, lon: -80.19, popM: 5.8, role: 'resort' },
  { iata: 'DFW', nameRu: 'Даллас', isoNum: '840', lat: 32.77, lon: -96.79, popM: 6.8, role: 'business' },
  { iata: 'SEA', nameRu: 'Сиэтл', isoNum: '840', lat: 47.45, lon: -122.31, popM: 2.6, role: 'regional' },
  { iata: 'DEN', nameRu: 'Денвер', isoNum: '840', lat: 39.86, lon: -104.67, popM: 2.3, role: 'regional' },
  { iata: 'LAS', nameRu: 'Лас-Вегас', isoNum: '840', lat: 36.08, lon: -115.15, popM: 1.9, role: 'resort' },
  { iata: 'BOS', nameRu: 'Бостон', isoNum: '840', lat: 42.36, lon: -71.01, popM: 2.8, role: 'regional' },
  { iata: 'ANC', nameRu: 'Анкоридж', isoNum: '840', lat: 61.17, lon: -150.00, popM: 0.4, role: 'regional' },
  { iata: 'HNL', nameRu: 'Гонолулу', isoNum: '840', lat: 21.32, lon: -157.92, popM: 0.9, role: 'resort' },
  { iata: 'YYZ', nameRu: 'Торонто', isoNum: '124', lat: 43.65, lon: -79.38, popM: 6.1, role: 'business' },
  { iata: 'YVR', nameRu: 'Ванкувер', isoNum: '124', lat: 49.28, lon: -123.12, popM: 2.6, role: 'regional' },
  { iata: 'YUL', nameRu: 'Монреаль', isoNum: '124', lat: 45.50, lon: -73.56, popM: 4.0, role: 'business' },
  { iata: 'YYC', nameRu: 'Калгари', isoNum: '124', lat: 51.12, lon: -114.01, popM: 1.2, role: 'regional' },
  { iata: 'YHZ', nameRu: 'Галифакс', isoNum: '124', lat: 44.88, lon: -63.51, popM: 0.45, role: 'regional' },
  { iata: 'MEX', nameRu: 'Мехико', isoNum: '484', lat: 19.43, lon: -99.13, popM: 20.5, role: 'capital' },
  { iata: 'CUN', nameRu: 'Канкун', isoNum: '484', lat: 21.16, lon: -86.85, popM: 1.4, role: 'resort' },
  { iata: 'GDL', nameRu: 'Гвадалахара', isoNum: '484', lat: 20.52, lon: -103.31, popM: 3.1, role: 'regional' },
  { iata: 'PVR', nameRu: 'Пуэрто-Вальярта', isoNum: '484', lat: 20.68, lon: -105.25, popM: 0.5, role: 'resort' },
  { iata: 'HAV', nameRu: 'Гавана', isoNum: '192', lat: 23.11, lon: -82.36, popM: 2.1, role: 'capital' },
  { iata: 'PUJ', nameRu: 'Пунта-Кана', isoNum: '214', lat: 18.56, lon: -68.37, popM: 1.1, role: 'resort' },
  { iata: 'PTY', nameRu: 'Панама', isoNum: '591', lat: 8.98, lon: -79.51, popM: 1.8, role: 'business' },
  { iata: 'SJO', nameRu: 'Сан-Хосе', isoNum: '188', lat: 9.99, lon: -84.21, popM: 1.2, role: 'capital' },
  { iata: 'KIN', nameRu: 'Кингстон', isoNum: '388', lat: 17.94, lon: -76.79, popM: 0.9, role: 'capital' },
  { iata: 'NAS', nameRu: 'Нассау', isoNum: '044', lat: 25.04, lon: -77.47, popM: 0.4, role: 'resort' },

  // South America
  { iata: 'GRU', nameRu: 'Сан-Паулу', isoNum: '076', lat: -23.55, lon: -46.63, popM: 20.0, role: 'business' },
  { iata: 'GIG', nameRu: 'Рио-де-Жанейро', isoNum: '076', lat: -22.90, lon: -43.17, popM: 12.2, role: 'resort' },
  { iata: 'BSB', nameRu: 'Бразилиа', isoNum: '076', lat: -15.79, lon: -47.88, popM: 4.1, role: 'capital' },
  { iata: 'MAO', nameRu: 'Манаус', isoNum: '076', lat: -3.04, lon: -60.05, popM: 1.4, role: 'regional' },
  { iata: 'SSA', nameRu: 'Салвадор', isoNum: '076', lat: -12.91, lon: -38.32, popM: 2.1, role: 'resort' },
  { iata: 'EZE', nameRu: 'Буэнос-Айрес', isoNum: '032', lat: -34.60, lon: -58.38, popM: 14.5, role: 'capital' },
  { iata: 'COR', nameRu: 'Кордова', isoNum: '032', lat: -31.32, lon: -64.21, popM: 1.1, role: 'regional' },
  { iata: 'USH', nameRu: 'Ушуайя', isoNum: '032', lat: -54.84, lon: -68.30, popM: 0.25, role: 'resort' },
  { iata: 'SCL', nameRu: 'Сантьяго', isoNum: '152', lat: -33.44, lon: -70.66, popM: 6.4, role: 'capital' },
  { iata: 'PMC', nameRu: 'Пуэрто-Монт', isoNum: '152', lat: -41.44, lon: -73.09, popM: 0.35, role: 'regional' },
  { iata: 'BOG', nameRu: 'Богота', isoNum: '170', lat: 4.71, lon: -74.07, popM: 9.2, role: 'capital' },
  { iata: 'CTG', nameRu: 'Картахена', isoNum: '170', lat: 10.44, lon: -75.51, popM: 0.9, role: 'resort' },
  { iata: 'LIM', nameRu: 'Лима', isoNum: '604', lat: -12.04, lon: -77.04, popM: 9.6, role: 'capital' },
  { iata: 'CUZ', nameRu: 'Куско', isoNum: '604', lat: -13.54, lon: -71.94, popM: 0.5, role: 'resort' },
  { iata: 'CCS', nameRu: 'Каракас', isoNum: '862', lat: 10.48, lon: -66.90, popM: 3.8, role: 'capital' },
  { iata: 'UIO', nameRu: 'Кито', isoNum: '218', lat: -0.13, lon: -78.36, popM: 2.0, role: 'capital' },
  { iata: 'LPB', nameRu: 'Ла-Пас', isoNum: '068', lat: -16.51, lon: -68.19, popM: 1.6, role: 'capital' },
  { iata: 'MVD', nameRu: 'Монтевидео', isoNum: '858', lat: -34.84, lon: -56.03, popM: 1.7, role: 'capital' },
  { iata: 'ASU', nameRu: 'Асунсьон', isoNum: '600', lat: -25.24, lon: -57.52, popM: 1.4, role: 'capital' },

  // Africa
  { iata: 'CAI', nameRu: 'Каир', isoNum: '818', lat: 30.04, lon: 31.23, popM: 18.0, role: 'capital' },
  { iata: 'SSH', nameRu: 'Шарм-эш-Шейх', isoNum: '818', lat: 27.91, lon: 34.33, popM: 0.9, role: 'resort' },
  { iata: 'HRG', nameRu: 'Хургада', isoNum: '818', lat: 27.18, lon: 33.80, popM: 0.6, role: 'resort' },
  { iata: 'LXR', nameRu: 'Луксор', isoNum: '818', lat: 25.67, lon: 32.71, popM: 0.5, role: 'resort' },
  { iata: 'CMN', nameRu: 'Касабланка', isoNum: '504', lat: 33.57, lon: -7.58, popM: 4.2, role: 'business' },
  { iata: 'RAK', nameRu: 'Марракеш', isoNum: '504', lat: 31.61, lon: -8.04, popM: 1.0, role: 'resort' },
  { iata: 'AGA', nameRu: 'Агадир', isoNum: '504', lat: 30.33, lon: -9.41, popM: 0.5, role: 'resort' },
  { iata: 'ALG', nameRu: 'Алжир', isoNum: '012', lat: 36.75, lon: 3.05, popM: 3.8, role: 'capital' },
  { iata: 'TUN', nameRu: 'Тунис', isoNum: '788', lat: 36.80, lon: 10.18, popM: 2.3, role: 'capital' },
  { iata: 'DJE', nameRu: 'Джерба', isoNum: '788', lat: 33.88, lon: 10.78, popM: 0.35, role: 'resort' },
  { iata: 'JNB', nameRu: 'Йоханнесбург', isoNum: '710', lat: -26.20, lon: 28.04, popM: 8.5, role: 'business' },
  { iata: 'CPT', nameRu: 'Кейптаун', isoNum: '710', lat: -33.92, lon: 18.42, popM: 4.1, role: 'resort' },
  { iata: 'DUR', nameRu: 'Дурбан', isoNum: '710', lat: -29.61, lon: 31.12, popM: 1.9, role: 'regional' },
  { iata: 'LOS', nameRu: 'Лагос', isoNum: '566', lat: 6.52, lon: 3.37, popM: 13.5, role: 'business' },
  { iata: 'ABV', nameRu: 'Абуджа', isoNum: '566', lat: 9.01, lon: 7.26, popM: 2.2, role: 'capital' },
  { iata: 'NBO', nameRu: 'Найроби', isoNum: '404', lat: -1.29, lon: 36.82, popM: 4.2, role: 'capital' },
  { iata: 'MBA', nameRu: 'Момбаса', isoNum: '404', lat: -4.03, lon: 39.59, popM: 0.8, role: 'resort' },
  { iata: 'ADD', nameRu: 'Аддис-Абеба', isoNum: '231', lat: 9.03, lon: 38.74, popM: 4.0, role: 'capital' },
  { iata: 'KRT', nameRu: 'Хартум', isoNum: '729', lat: 15.50, lon: 32.56, popM: 5.2, role: 'capital' },
  { iata: 'JUB', nameRu: 'Джуба', isoNum: '728', lat: 4.85, lon: 31.57, popM: 0.7, role: 'capital' },
  { iata: 'ACC', nameRu: 'Аккра', isoNum: '288', lat: 5.61, lon: -0.17, popM: 2.8, role: 'capital' },
  { iata: 'DKR', nameRu: 'Дакар', isoNum: '686', lat: 14.67, lon: -17.44, popM: 2.6, role: 'capital' },
  { iata: 'FIH', nameRu: 'Киншаса', isoNum: '180', lat: -4.39, lon: 15.44, popM: 9.0, role: 'capital' },
  { iata: 'LAD', nameRu: 'Луанда', isoNum: '024', lat: -8.86, lon: 13.23, popM: 5.2, role: 'capital' },
  { iata: 'DAR', nameRu: 'Дар-эс-Салам', isoNum: '834', lat: -6.88, lon: 39.20, popM: 4.0, role: 'business' },
  { iata: 'ZNZ', nameRu: 'Занзибар', isoNum: '834', lat: -6.22, lon: 39.22, popM: 0.5, role: 'resort' },
  { iata: 'TNR', nameRu: 'Антананариву', isoNum: '450', lat: -18.80, lon: 47.48, popM: 2.0, role: 'capital' },

  // Oceania
  { iata: 'SYD', nameRu: 'Сидней', isoNum: '036', lat: -33.86, lon: 151.20, popM: 5.0, role: 'business' },
  { iata: 'MEL', nameRu: 'Мельбурн', isoNum: '036', lat: -37.81, lon: 144.96, popM: 4.6, role: 'business' },
  { iata: 'PER', nameRu: 'Перт', isoNum: '036', lat: -31.95, lon: 115.86, popM: 2.0, role: 'regional' },
  { iata: 'BNE', nameRu: 'Брисбен', isoNum: '036', lat: -27.38, lon: 153.12, popM: 2.1, role: 'regional' },
  { iata: 'CNS', nameRu: 'Кэрнс', isoNum: '036', lat: -16.89, lon: 145.76, popM: 0.4, role: 'resort' },
  { iata: 'HBA', nameRu: 'Хобарт', isoNum: '036', lat: -42.84, lon: 147.51, popM: 0.35, role: 'regional' },
  { iata: 'DRW', nameRu: 'Дарвин', isoNum: '036', lat: -12.41, lon: 130.88, popM: 0.3, role: 'regional' },
  { iata: 'AKL', nameRu: 'Окленд', isoNum: '554', lat: -36.85, lon: 174.76, popM: 1.6, role: 'business' },
  { iata: 'CHC', nameRu: 'Крайстчерч', isoNum: '554', lat: -43.49, lon: 172.53, popM: 0.5, role: 'regional' },
  { iata: 'ZQN', nameRu: 'Квинстаун', isoNum: '554', lat: -45.02, lon: 168.74, popM: 0.25, role: 'resort' },
  { iata: 'NAN', nameRu: 'Нади', isoNum: '242', lat: -17.76, lon: 177.44, popM: 0.35, role: 'resort' },
  { iata: 'POM', nameRu: 'Порт-Морсби', isoNum: '598', lat: -9.44, lon: 147.22, popM: 0.6, role: 'capital' },

  // Greenland (Snowy Arctic Airports)
  { iata: 'GOH', nameRu: 'Нуук', isoNum: '304', lat: 64.19, lon: -51.68, popM: 0.45, role: 'capital' },
  { iata: 'SFJ', nameRu: 'Кангерлуссуак', isoNum: '304', lat: 67.01, lon: -50.71, popM: 0.30, role: 'regional' },
  { iata: 'JAV', nameRu: 'Илулиссат', isoNum: '304', lat: 69.24, lon: -51.06, popM: 0.25, role: 'resort' },

  // Antarctica (Polar Airfields & Research Hubs)
  { iata: 'MCM', nameRu: 'Мак-Мердо', isoNum: '010', lat: -77.85, lon: 166.67, popM: 0.45, role: 'capital' },
  { iata: 'NVL', nameRu: 'Новолазаревская', isoNum: '010', lat: -70.77, lon: 11.83, popM: 0.35, role: 'business' },
  { iata: 'RTH', nameRu: 'Ротера', isoNum: '010', lat: -67.57, lon: -68.13, popM: 0.30, role: 'regional' },
  { iata: 'VOS', nameRu: 'Станция Восток', isoNum: '010', lat: -78.46, lon: 106.84, popM: 0.25, role: 'regional' },
];

function polygonSignedAreaAndCentroid(ring: [number, number][]): { area: number; cx: number; cy: number } {
  let twoArea = 0;
  let cxSum = 0;
  let cySum = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const x0 = ring[j][0];
    const y0 = ring[j][1];
    const x1 = ring[i][0];
    const y1 = ring[i][1];
    const cross = x0 * y1 - x1 * y0;
    twoArea += cross;
    cxSum += (x0 + x1) * cross;
    cySum += (y0 + y1) * cross;
  }
  const area = Math.abs(twoArea) * 0.5;
  if (Math.abs(twoArea) < 1e-6) {
    let sx = 0;
    let sy = 0;
    for (const [x, y] of ring) {
      sx += x;
      sy += y;
    }
    return { area, cx: sx / Math.max(1, ring.length), cy: sy / Math.max(1, ring.length) };
  }
  return {
    area,
    cx: cxSum / (3 * twoArea),
    cy: cySum / (3 * twoArea),
  };
}

function findInteriorLabelPoint(
  poly: [number, number][][],
  pMinX: number,
  pMaxX: number,
  pMinY: number,
  pMaxY: number,
  fallbackX: number,
  fallbackY: number
): [number, number] {
  const outer = poly[0];
  const isInside = (x: number, y: number): boolean => {
    if (!pointInRing(x, y, outer)) return false;
    for (let h = 1; h < poly.length; h++) {
      if (pointInRing(x, y, poly[h])) return false;
    }
    return true;
  };

  if (isInside(fallbackX, fallbackY)) {
    return [fallbackX, fallbackY];
  }

  // Horizontal scanline chord search to pick the widest solid span inside concave landmass
  let bestSpan = -1;
  let bestPt: [number, number] = [fallbackX, fallbackY];
  const rows = 9;
  const cols = 15;
  for (let r = 1; r < rows; r++) {
    const py = pMinY + ((pMaxY - pMinY) * r) / rows;
    let runStart: number | null = null;
    for (let c = 0; c <= cols; c++) {
      const px = pMinX + ((pMaxX - pMinX) * c) / cols;
      const inside = c < cols && isInside(px, py);
      if (inside && runStart === null) {
        runStart = px;
      } else if (!inside && runStart !== null) {
        const span = px - runStart;
        if (span > bestSpan) {
          bestSpan = span;
          bestPt = [(runStart + px) * 0.5, py];
        }
        runStart = null;
      }
    }
  }
  return bestPt;
}

function computeTerritoryMetrics(polygons: [number, number][][][]): {
  bbox: { minX: number; minY: number; maxX: number; maxY: number };
  centroid: [number, number];
  labelPos: [number, number];
  labelSpan: number;
} {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let bestArea = -1;
  let bestPoly: [number, number][][] | null = null;
  let bestCx = 0;
  let bestCy = 0;
  let bestPMinX = 0;
  let bestPMaxX = 0;
  let bestPMinY = 0;
  let bestPMaxY = 0;

  for (const poly of polygons) {
    const outer = poly[0];
    if (!outer || outer.length < 3) continue;
    let pMinX = Infinity;
    let pMaxX = -Infinity;
    let pMinY = Infinity;
    let pMaxY = -Infinity;
    for (const [x, y] of outer) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
      if (x < pMinX) pMinX = x;
      if (x > pMaxX) pMaxX = x;
      if (y < pMinY) pMinY = y;
      if (y > pMaxY) pMaxY = y;
    }
    const { area, cx, cy } = polygonSignedAreaAndCentroid(outer);
    if (area > bestArea) {
      bestArea = area;
      bestPoly = poly;
      bestCx = cx;
      bestCy = cy;
      bestPMinX = pMinX;
      bestPMaxX = pMaxX;
      bestPMinY = pMinY;
      bestPMaxY = pMaxY;
    }
  }

  const labelPos =
    bestPoly !== null
      ? findInteriorLabelPoint(bestPoly, bestPMinX, bestPMaxX, bestPMinY, bestPMaxY, bestCx, bestCy)
      : [bestCx, bestCy] as [number, number];

  const mainW = Math.max(0, bestPMaxX - bestPMinX);
  const labelSpan = Math.min(mainW, Math.sqrt(Math.max(0, bestArea)) * 1.45);

  return {
    bbox: { minX, minY, maxX, maxY },
    centroid: [bestCx, bestCy],
    labelPos,
    labelSpan,
  };
}

export function pointInRing(x: number, y: number, ring: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function pointInCountryPolygons(x: number, y: number, country: CountryStatic): boolean {
  const { bbox } = country;
  if (x < bbox.minX || x > bbox.maxX || y < bbox.minY || y > bbox.maxY) {
    return false;
  }
  for (const poly of country.polygons) {
    if (poly.length === 0) continue;
    if (pointInRing(x, y, poly[0])) {
      let inHole = false;
      for (let h = 1; h < poly.length; h++) {
        if (pointInRing(x, y, poly[h])) {
          inHole = true;
          break;
        }
      }
      if (!inHole) return true;
    }
  }
  return false;
}

function simplifyRing(ring: [number, number][], epsilon: number): [number, number][] {
  if (ring.length <= 6) return ring;
  const sqEps = epsilon * epsilon;

  const keep = new Uint8Array(ring.length);
  keep[0] = 1;
  keep[ring.length - 1] = 1;

  const stack: [number, number][] = [[0, ring.length - 1]];
  while (stack.length > 0) {
    const [start, end] = stack.pop()!;
    if (end - start <= 1) continue;

    const ax = ring[start][0];
    const ay = ring[start][1];
    const bx = ring[end][0];
    const by = ring[end][1];
    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;

    let maxDistSq = 0;
    let maxIdx = -1;

    for (let i = start + 1; i < end; i++) {
      const px = ring[i][0];
      const py = ring[i][1];
      let distSq: number;
      if (lenSq < 1e-12) {
        distSq = (px - ax) * (px - ax) + (py - ay) * (py - ay);
      } else {
        const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
        const projX = ax + t * dx;
        const projY = ay + t * dy;
        distSq = (px - projX) * (px - projX) + (py - projY) * (py - projY);
      }
      if (distSq > maxDistSq) {
        maxDistSq = distSq;
        maxIdx = i;
      }
    }

    if (maxDistSq > sqEps && maxIdx !== -1) {
      keep[maxIdx] = 1;
      stack.push([start, maxIdx], [maxIdx, end]);
    }
  }

  const out: [number, number][] = [];
  for (let i = 0; i < ring.length; i++) {
    if (keep[i]) out.push(ring[i]);
  }
  return out.length >= 4 ? out : ring;
}

function unwrapGeoRing(ring: number[][], startLonHint?: number): number[][] {
  if (ring.length === 0) return [];
  let firstLon = ring[0][0];
  if (startLonHint !== undefined) {
    while (firstLon - startLonHint > 180) firstLon -= 360;
    while (firstLon - startLonHint < -180) firstLon += 360;
  }
  const out: number[][] = [[firstLon, ring[0][1]]];
  let prevLon = firstLon;
  for (let i = 1; i < ring.length; i++) {
    let lon = ring[i][0];
    while (lon - prevLon > 180) lon -= 360;
    while (lon - prevLon < -180) lon += 360;
    out.push([lon, ring[i][1]]);
    prevLon = lon;
  }
  return out;
}

function clipRingLonPlane(
  ring: number[][],
  edgeLon: number,
  keepGreaterOrEqual: boolean
): number[][] {
  if (ring.length < 3) return [];
  const open =
    ring.length > 1 &&
    Math.abs(ring[0][0] - ring[ring.length - 1][0]) < 1e-9 &&
    Math.abs(ring[0][1] - ring[ring.length - 1][1]) < 1e-9
      ? ring.slice(0, -1)
      : ring;
  if (open.length < 3) return [];

  const isInside = (p: number[]) => (keepGreaterOrEqual ? p[0] >= edgeLon : p[0] <= edgeLon);
  const intersect = (a: number[], b: number[]): number[] => {
    const dx = b[0] - a[0];
    if (Math.abs(dx) < 1e-12) return [edgeLon, a[1]];
    const t = (edgeLon - a[0]) / dx;
    return [edgeLon, a[1] + t * (b[1] - a[1])];
  };

  const out: number[][] = [];
  for (let i = 0; i < open.length; i++) {
    const curr = open[i];
    const prev = open[(i + open.length - 1) % open.length];
    const currIn = isInside(curr);
    const prevIn = isInside(prev);
    if (currIn) {
      if (!prevIn) out.push(intersect(prev, curr));
      out.push(curr);
    } else if (prevIn) {
      out.push(intersect(prev, curr));
    }
  }
  if (out.length < 3) return [];
  out.push([out[0][0], out[0][1]]);
  return out;
}

function clipRingLonBand(ring: number[][], minLon: number, maxLon: number, shiftLon: number): number[][] {
  const leftClipped = clipRingLonPlane(ring, minLon, true);
  if (leftClipped.length < 4) return [];
  const rightClipped = clipRingLonPlane(leftClipped, maxLon, false);
  if (rightClipped.length < 4) return [];
  return rightClipped.map(([lon, lat]) => [
    Math.max(-180, Math.min(180, lon + shiftLon)),
    lat,
  ]);
}

function buildAntarcticaPolarPolygon(rawPoly: number[][][], epsilon = 0.065): [number, number][][][] | null {
  if (!rawPoly[0] || rawPoly.length < 2) return null;
  const outerMaxLat = Math.max(...rawPoly[0].map((q) => q[1]));
  if (outerMaxLat > -89) return null;

  const coast = unwrapGeoRing(rawPoly[1]);
  if (coast.length < 10) return null;

  const startLon = coast[0][0];
  const endLon = coast[coast.length - 1][0];
  const projectedCoast = simplifyRing(
    coast.map(([lon, lat]) => projectGeo(Math.max(-180, Math.min(180, lon)), lat)),
    epsilon
  );

  // Append South Pole frame closure edge in 120px steps after simplification
  if (endLon > startLon + 300) {
    for (let x = WORLD_WIDTH; x >= 0; x -= 120) {
      projectedCoast.push([x, WORLD_HEIGHT]);
    }
  } else if (endLon < startLon - 300) {
    for (let x = 0; x <= WORLD_WIDTH; x += 120) {
      projectedCoast.push([x, WORLD_HEIGHT]);
    }
  }
  projectedCoast.push([projectedCoast[0][0], projectedCoast[0][1]]);

  return [[projectedCoast]];
}

function splitAndProjectPolygon(rawPoly: number[][][], epsilon = 0.065): [number, number][][][] {
  if (!rawPoly[0] || rawPoly[0].length < 3) return [];

  const outerUnwrapped = unwrapGeoRing(rawPoly[0]);
  let minLon = Infinity;
  let maxLon = -Infinity;
  for (const [lon] of outerUnwrapped) {
    if (lon < minLon) minLon = lon;
    if (lon > maxLon) maxLon = lon;
  }

  // Fast path: polygon doesn't cross ±180° antimeridian
  if (minLon >= -180 && maxLon <= 180) {
    return [
      rawPoly.map((ring, idx) =>
        simplifyRing((idx === 0 ? outerUnwrapped : unwrapGeoRing(ring, outerUnwrapped[0][0])).map(([lon, lat]) => projectGeo(lon, lat)), epsilon)
      ),
    ];
  }

  // Split polygon cleanly across antimeridian bands [k*360 - 180, k*360 + 180]
  const unwrappedRings = rawPoly.map((ring, idx) =>
    idx === 0 ? outerUnwrapped : unwrapGeoRing(ring, outerUnwrapped[0][0])
  );
  const kMin = Math.floor((minLon + 180 + 1e-6) / 360);
  const kMax = Math.floor((maxLon + 180 - 1e-6) / 360);
  const resultPolys: [number, number][][][] = [];

  for (let k = kMin; k <= kMax; k++) {
    const bMin = k * 360 - 180;
    const bMax = k * 360 + 180;
    const shift = -k * 360;
    const clippedOuter = clipRingLonBand(unwrappedRings[0], bMin, bMax, shift);
    if (clippedOuter.length < 4) continue;

    const polyRings: [number, number][][] = [
      simplifyRing(clippedOuter.map(([lon, lat]) => projectGeo(lon, lat)), epsilon),
    ];

    for (let h = 1; h < unwrappedRings.length; h++) {
      const clippedHole = clipRingLonBand(unwrappedRings[h], bMin, bMax, shift);
      if (clippedHole.length >= 4) {
        polyRings.push(simplifyRing(clippedHole.map(([lon, lat]) => projectGeo(lon, lat)), epsilon));
      }
    }
    resultPolys.push(polyRings);
  }

  return resultPolys;
}

function projectGeoRings(rawRings: number[][][], epsilon = 0.055): [number, number][][] {
  return rawRings.map((ring) => simplifyRing(ring.map(([lon, lat]) => projectGeo(lon, lat)), epsilon));
}

function isCrimeaPolygon(outerGeoRing: number[][]): boolean {
  let minLon = Infinity;
  let maxLon = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  for (const [lon, lat] of outerGeoRing) {
    if (lon < minLon) minLon = lon;
    if (lon > maxLon) maxLon = lon;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
  }
  // Exact bounding box of Crimea peninsula polygon inside world-atlas 50m
  return minLon >= 32.2 && maxLon <= 36.8 && minLat >= 44.2 && maxLat <= 46.4;
}

export interface WorldGeoDataset {
  countries: CountryStatic[];
  airports: AirportStatic[];
  countryByIsoNum: Map<string, CountryStatic>;
  spatialGrid: number[][]; // 60 x 30 grid cells storing country numericIds
  gridCols: number;
  gridRows: number;
}

let cachedDataset: WorldGeoDataset | null = null;

export function getWorldGeoDataset(): WorldGeoDataset {
  if (cachedDataset) return cachedDataset;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const topo = countries50m as any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const geoCollection = topojson.feature(topo, topo.objects.countries) as any;

  const countries: CountryStatic[] = [];
  const countryByIsoNum = new Map<string, CountryStatic>();
  let crimeaPolygons: [number, number][][][] = [];

  for (const feature of geoCollection.features) {
    const rawId = feature.id !== undefined && feature.id !== null ? String(feature.id) : '';
    const propName = String(feature.properties?.name ?? '');
    // Skip tiny duplicate territory quirks (Antarctica '010' IS included now!)
    if (!feature.geometry) continue;
    if (propName === 'Ashmore and Cartier Is.' || propName === 'Indian Ocean Ter.' || propName === 'Siachen Glacier') continue;

    const isoNum = rawId || `NAME:${propName}`;

    const rawPolys: number[][][][] =
      feature.geometry.type === 'Polygon'
        ? [feature.geometry.coordinates]
        : feature.geometry.coordinates;

    const filteredPolys: [number, number][][][] = [];

    for (const rawPoly of rawPolys) {
      if (isoNum === '643' && rawPoly[0] && isCrimeaPolygon(rawPoly[0])) {
        // Carve out Crimea from Russia's multipolygon into independent sovereign CRM
        crimeaPolygons.push(projectGeoRings(rawPoly, 0.04));
        continue;
      }

      if (isoNum === '010') {
        const polarPoly = buildAntarcticaPolarPolygon(rawPoly, 0.065);
        if (polarPoly) {
          filteredPolys.push(...polarPoly);
          continue;
        }
      }

      // Split any ±180° antimeridian crossing polygons cleanly so zero horizontal wraparound bands occur
      const splitProjectedPolys = splitAndProjectPolygon(rawPoly, 0.065);
      for (const projected of splitProjectedPolys) {
        const valid = projected[0]?.some(([, y]) => y < WORLD_HEIGHT - 1);
        if (valid) {
          filteredPolys.push(projected);
        }
      }
    }

    if (filteredPolys.length === 0) continue;

    const meta = COUNTRY_META_BY_ISO_NUM[isoNum];
    if (!meta) {
      const extraRu = EXTRA_RU_NAMES_BY_EN[propName];
      const nameRu = extraRu?.nameRu ?? (propName || `Территория ${isoNum}`);
      const iso3 = extraRu?.iso3 ?? (rawId ? rawId.padStart(3, '0') : 'TER');
      const { bbox, centroid, labelPos, labelSpan } = computeTerritoryMetrics(filteredPolys);
      const numericId = countries.length;
      const country: CountryStatic = {
        numericId,
        isoNumeric: isoNum,
        iso3,
        nameRu,
        mapLabel: nameRu,
        continent: inferContinent(centroid[0], centroid[1]),
        unlockCost: 12_000_000,
        baseGdpIndex: 1.05,
        landingFee: 480,
        taxRate: 0.14,
        isCrimea: false,
        isSnowy: isoNum === '304' || isoNum === '010',
        polygons: filteredPolys,
        bbox,
        centroid,
        labelPos,
        labelSpan,
      };
      countries.push(country);
      countryByIsoNum.set(isoNum, country);
      continue;
    }

    const { bbox, centroid, labelPos, labelSpan } = computeTerritoryMetrics(filteredPolys);
    const numericId = countries.length;
    const country: CountryStatic = {
      numericId,
      isoNumeric: isoNum,
      iso3: meta.iso3,
      nameRu: meta.nameRu,
      mapLabel: meta.mapLabel ?? meta.nameRu,
      continent: meta.continent,
      unlockCost: meta.unlockCost,
      baseGdpIndex: meta.baseGdpIndex,
      landingFee: meta.landingFee,
      taxRate: meta.taxRate,
      isCrimea: false,
      isSnowy: Boolean(meta.isSnowy),
      polygons: filteredPolys,
      bbox,
      centroid,
      labelPos,
      labelSpan,
    };
    countries.push(country);
    countryByIsoNum.set(isoNum, country);
  }

  // Fallback if Crimea polygon wasn't matched (safety)
  if (crimeaPolygons.length === 0) {
    const fallbackGeo = [
      [
        [33.59, 46.10],
        [35.00, 45.73],
        [36.58, 45.39],
        [36.39, 45.06],
        [35.09, 44.80],
        [33.91, 44.39],
        [33.45, 44.55],
        [32.51, 45.40],
        [33.59, 46.10],
      ],
    ];
    crimeaPolygons = [projectGeoRings(fallbackGeo)];
  }

  // Add Independent Crimea (CRM) as sovereign state
  const crmMeta = COUNTRY_META_BY_ISO_NUM.CRM;
  const crmGeo = computeTerritoryMetrics(crimeaPolygons);
  const crimeaCountry: CountryStatic = {
    numericId: countries.length,
    isoNumeric: 'CRM',
    iso3: crmMeta.iso3,
    nameRu: crmMeta.nameRu,
    mapLabel: crmMeta.mapLabel ?? crmMeta.nameRu,
    continent: crmMeta.continent,
    unlockCost: crmMeta.unlockCost,
    baseGdpIndex: crmMeta.baseGdpIndex,
    landingFee: crmMeta.landingFee,
    taxRate: crmMeta.taxRate,
    isCrimea: true,
    isSnowy: false,
    polygons: crimeaPolygons,
    bbox: crmGeo.bbox,
    centroid: crmGeo.centroid,
    labelPos: crmGeo.labelPos,
    labelSpan: crmGeo.labelSpan,
  };
  countries.push(crimeaCountry);
  countryByIsoNum.set('CRM', crimeaCountry);

  // Build Airports: first add all curated seed cities
  const airports: AirportStatic[] = [];
  const countriesWithAirports = new Set<number>();

  for (const seed of SEED_CITIES) {
    const country = countryByIsoNum.get(seed.isoNum);
    if (!country) continue;
    const [wx, wy] = projectGeo(seed.lon, seed.lat);
    airports.push({
      id: airports.length,
      iata: seed.iata,
      nameRu: seed.nameRu,
      countryId: country.numericId,
      lat: seed.lat,
      lon: seed.lon,
      worldX: wx,
      worldY: wy,
      populationMillions: seed.popM,
      hubRole: seed.role,
    });
    countriesWithAirports.add(country.numericId);
  }

  // Procedural fallback airport spawning strictly inside polygon for remaining countries
  for (const country of countries) {
    if (countriesWithAirports.has(country.numericId)) continue;
    const areaApprox = (country.bbox.maxX - country.bbox.minX) * (country.bbox.maxY - country.bbox.minY);
    if (areaApprox < 18) continue; // Skip micro-territories

    const spawnPos = findPointInsideCountry(country);
    if (!spawnPos) continue;

    const [lon, lat] = unprojectWorld(spawnPos[0], spawnPos[1]);
    const cleanLatin = country.iso3.replace(/[^A-Za-z0-9]/g, '').slice(0, 3).toUpperCase();
    const fallbackIata = /^[A-Z]{3}$/.test(cleanLatin)
      ? cleanLatin
      : `A${String(airports.length).padStart(2, '0')}`;
    airports.push({
      id: airports.length,
      iata: fallbackIata,
      nameRu: country.nameRu,
      countryId: country.numericId,
      lat,
      lon,
      worldX: spawnPos[0],
      worldY: spawnPos[1],
      populationMillions: 0.9,
      hubRole: 'regional',
    });
  }

  // Build Uniform Spatial Grid for O(1) country hit-testing
  const gridCols = 60;
  const gridRows = 30;
  const spatialGrid: number[][] = Array.from({ length: gridCols * gridRows }, () => []);
  const cellW = WORLD_WIDTH / gridCols;
  const cellH = WORLD_HEIGHT / gridRows;

  for (const c of countries) {
    const minCol = Math.max(0, Math.floor(c.bbox.minX / cellW));
    const maxCol = Math.min(gridCols - 1, Math.floor(c.bbox.maxX / cellW));
    const minRow = Math.max(0, Math.floor(c.bbox.minY / cellH));
    const maxRow = Math.min(gridRows - 1, Math.floor(c.bbox.maxY / cellH));
    for (let r = minRow; r <= maxRow; r++) {
      for (let col = minCol; col <= maxCol; col++) {
        spatialGrid[r * gridCols + col].push(c.numericId);
      }
    }
  }

  cachedDataset = {
    countries,
    airports,
    countryByIsoNum,
    spatialGrid,
    gridCols,
    gridRows,
  };
  return cachedDataset;
}

function findPointInsideCountry(country: CountryStatic): [number, number] | null {
  const [cx, cy] = country.centroid;
  if (pointInCountryPolygons(cx, cy, country)) return [cx, cy];

  // Fallback deterministic grid search inside bbox
  const { minX, minY, maxX, maxY } = country.bbox;
  for (let i = 1; i <= 5; i++) {
    for (let j = 1; j <= 5; j++) {
      const px = minX + ((maxX - minX) * i) / 6;
      const py = minY + ((maxY - minY) * j) / 6;
      if (pointInCountryPolygons(px, py, country)) return [px, py];
    }
  }
  return null;
}

function inferContinent(worldX: number, worldY: number): ContinentId {
  const [lon, lat] = unprojectWorld(worldX, worldY);
  if (lon < -30) return lat > 12 ? 'North America' : 'South America';
  if (lon > 110 && lat < -10) return 'Oceania';
  if (lat > 35 && lon >= -25 && lon <= 50) return 'Europe';
  if (lat < 35 && lon >= -25 && lon <= 52) return 'Africa';
  return 'Asia';
}

export function findCountryAtWorldPoint(
  dataset: WorldGeoDataset,
  worldX: number,
  worldY: number
): CountryStatic | null {
  if (worldX < 0 || worldX >= WORLD_WIDTH || worldY < 0 || worldY >= WORLD_HEIGHT) {
    return null;
  }
  const col = Math.floor((worldX / WORLD_WIDTH) * dataset.gridCols);
  const row = Math.floor((worldY / WORLD_HEIGHT) * dataset.gridRows);
  const candidates = dataset.spatialGrid[row * dataset.gridCols + col];
  if (!candidates) return null;

  // Iterate reverse so smaller/enclave countries (like Crimea) checked carefully
  for (let i = candidates.length - 1; i >= 0; i--) {
    const country = dataset.countries[candidates[i]];
    if (pointInCountryPolygons(worldX, worldY, country)) {
      return country;
    }
  }
  return null;
}
