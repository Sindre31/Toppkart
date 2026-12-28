/** Varsoms varslingsregion for hver tur. Generert av
 *  `scripts/avalanche-regions/build_regions.py` — ikke rediger for hånd.
 *
 *  `null` er en topp utenfor alle regionene. Det er et svar, ikke et hull:
 *  en tur som mangler i tabellen feiler testen, en som står med `null` gjør
 *  det ikke. */
export const AVALANCHE_REGION: Readonly<Record<string, number | null>> = {
  gievdnerassa: 3007, // Vest-Finnmark
  "stortinden-langfjord": 3007, // Vest-Finnmark
  laslettind: 3007, // Vest-Finnmark
  vassnestind: 3007, // Vest-Finnmark
  storgalten: 3010, // Lyngen
  "store-skalltinden": 3011, // Tromsø
  "store-blamann": 3011, // Tromsø
  kjolen: 3011, // Tromsø
  rodtinden: 3011, // Tromsø
  storfjellet: 3010, // Lyngen
  skarlitinden: 3010, // Lyngen
  fastdalstinden: 3010, // Lyngen
  tromsdalstinden: 3011, // Tromsø
  gabrielfjellet: 3010, // Lyngen
  rornestinden: 3010, // Lyngen
  hamperokken: 3010, // Lyngen
  kavringtinden: 3010, // Lyngen
  fagerfjellet: 3010, // Lyngen
  "hesten-segla": 3012, // Sør-Troms
  keipen: 3012, // Sør-Troms
  husfjellet: 3012, // Sør-Troms
  breitinden: 3012, // Sør-Troms
  skolpan: 3012, // Sør-Troms
  "tredje-svanfjell": 3012, // Sør-Troms
  lonketind: 3012, // Sør-Troms
  hattfjellet: 3012, // Sør-Troms
  stortussen: 3012, // Sør-Troms
  litletussen: 3012, // Sør-Troms
  slattheia: 3012, // Sør-Troms
  istinden: 3013, // Indre Troms
  skjellesvikgalten: 3012, // Sør-Troms
  nona: 3012, // Sør-Troms
  trolltinden: 3012, // Sør-Troms
  arbostadtinden: 3012, // Sør-Troms
  klaptinden: 3012, // Sør-Troms
  toppen: 3012, // Sør-Troms
  lundenesgalten: 3012, // Sør-Troms
  "middagstinden-andorja": 3012, // Sør-Troms
  skartinden: 3012, // Sør-Troms
  langlitinden: 3012, // Sør-Troms
  krakrotinden: 3012, // Sør-Troms
  ristinden: 3012, // Sør-Troms
  snotinden: 3012, // Sør-Troms
  "storhornet-kvafjord": 3012, // Sør-Troms
  vetefjellet: 3012, // Sør-Troms
  storlitinden: 3012, // Sør-Troms
  "stortinden-rolla": 3012, // Sør-Troms
  rundtind: 3012, // Sør-Troms
  sula: 3012, // Sør-Troms
  heia: 3012, // Sør-Troms
  hinnstein: 3012, // Sør-Troms
  lasselitinden: 3012, // Sør-Troms
  hemmestadfjellet: 3012, // Sør-Troms
  "middagstinden-kvafjord": 3012, // Sør-Troms
  nattmalsfjellet: 3012, // Sør-Troms
  horntindan: 3012, // Sør-Troms
  tverrfjellet: 3012, // Sør-Troms
  spanstinden: 3012, // Sør-Troms
  sorvikfjellet: 3012, // Sør-Troms
  melaaksla: 3012, // Sør-Troms
  "rundfjellet-harstad": 3012, // Sør-Troms
  jakobstinden: 3014, // Lofoten og Vesterålen
  "stortinden-sortland": 3014, // Lofoten og Vesterålen
  haukebotinden: 3012, // Sør-Troms
  reinspalen: 3014, // Lofoten og Vesterålen
  satertinden: 3014, // Lofoten og Vesterålen
  kongsviktinden: 3014, // Lofoten og Vesterålen
  "snotinden-tjeldsund": 3014, // Lofoten og Vesterålen
  taraldsviktinden: 3014, // Lofoten og Vesterålen
  nonstinden: 3014, // Lofoten og Vesterålen
  snotindan: 3014, // Lofoten og Vesterålen
  fiskefjordtindan: 3014, // Lofoten og Vesterålen
  moysalen: 3014, // Lofoten og Vesterålen
  forselvtinden: 3014, // Lofoten og Vesterålen
  middagsfjellet: 3014, // Lofoten og Vesterålen
  strandtinden: 3014, // Lofoten og Vesterålen
  jotind: 3015, // Ofoten
  forkledalstindan: 3014, // Lofoten og Vesterålen
  lakselvtindan: 3014, // Lofoten og Vesterålen
  siriskolten: 3015, // Ofoten
  trollfjellet: 3015, // Ofoten
  sebortinden: 3014, // Lofoten og Vesterålen
  helligtinden: 3015, // Ofoten
  kvasstinden: 3014, // Lofoten og Vesterålen
  rombakstotta: 3015, // Ofoten
  beisfjordtotta: 3015, // Ofoten
  pilan: 3014, // Lofoten og Vesterålen
  litletind: 3015, // Ofoten
  geitgaljen: 3014, // Lofoten og Vesterålen
  skjomtinden: 3015, // Ofoten
  torskmannen: 3014, // Lofoten og Vesterålen
  rundfjellet: 3014, // Lofoten og Vesterålen
  kleppstadheia: 3014, // Lofoten og Vesterålen
  "varden-smaatindan": 3014, // Lofoten og Vesterålen
  himmeltindan: 3014, // Lofoten og Vesterålen
  gangnesaksla: 3015, // Ofoten
  justadtinden: 3014, // Lofoten og Vesterålen
  stornappstinden: 3014, // Lofoten og Vesterålen
  heggmotinden: 3016, // Salten
  kvalhornet: 3016, // Salten
  kistrandtindan: 3016, // Salten
  midtitinden: 3016, // Salten
  sandhornet: 3017, // Svartisen
  tortenviktinden: 3017, // Svartisen
  tomskjevelen: 3018, // Helgeland
  lukttinden: 3018, // Helgeland
  vassfjellet: 3020, // Sør-Trøndelag
  krakfjellet: 3020, // Sør-Trøndelag
  rensfjellet: 3020, // Sør-Trøndelag
  snota: 3022, // Trollheimen
  storbekkhoa: 3022, // Trollheimen
  okla: 3022, // Trollheimen
  storhornet: 3022, // Trollheimen
  kirketaket: 3023, // Romsdal
  skarven: 3023, // Romsdal
  mjolvafjellet: 3023, // Romsdal
  blanebba: 3023, // Romsdal
  ospetinden: 3023, // Romsdal
  middagstinden: 3023, // Romsdal
  auskjeret: 3024, // Sunnmøre
  snohetta: 3025, // Nord-Gudbrandsdalen
  jonshornet: 3024, // Sunnmøre
  ytstevasshornet: 3024, // Sunnmøre
  rana: 3024, // Sunnmøre
  kolastinden: 3024, // Sunnmøre
  vassdalstinden: 3024, // Sunnmøre
  saudehornet: 3024, // Sunnmøre
  slogen: 3024, // Sunnmøre
  torvloysa: 3024, // Sunnmøre
  skarene: 3024, // Sunnmøre
  melshornet: 3024, // Sunnmøre
  jakta: 3024, // Sunnmøre
  skarasalen: 3024, // Sunnmøre
  kvitegga: 3024, // Sunnmøre
  hornindalsrokken: 3027, // Indre Fjordane
  sunndalsnipa: 3024, // Sunnmøre
  eidskyrkja: 3024, // Sunnmøre
  rondslottet: 3025, // Nord-Gudbrandsdalen
  glitregga: 3027, // Indre Fjordane
  storronden: 3025, // Nord-Gudbrandsdalen
  skala: 3027, // Indre Fjordane
  skarsteinfjellet: 3027, // Indre Fjordane
  lodalskapa: 3027, // Indre Fjordane
  snonipa: 3027, // Indre Fjordane
  glittertinden: 3028, // Jotunheimen
  galdhopiggen: 3028, // Jotunheimen
  nautgardstinden: 3028, // Jotunheimen
  gronlifjellet: 3027, // Indre Fjordane
  gotdalsnipa: 3027, // Indre Fjordane
  steindalsnosi: 3028, // Jotunheimen
  besshoe: 3028, // Jotunheimen
  fanaraken: 3028, // Jotunheimen
  heimdalshoe: 3028, // Jotunheimen
  eggja: 3027, // Indre Fjordane
  kvamshesten: 3027, // Indre Fjordane
  rasletinden: 3028, // Jotunheimen
  banseterkampen: 3042, // Oppland sør
  venevassegga: 3027, // Indre Fjordane
  molden: 3029, // Indre Sogn
  synshorn: 3028, // Jotunheimen
  togga: 3029, // Indre Sogn
  bitihorn: 3028, // Jotunheimen
  tylderingen: 3029, // Indre Sogn
  ulvsjoberget: 3043, // Hedmark
  nevelfjell: 3042, // Oppland sør
  slettind: 3032, // Hallingdal
  kyrkjebonosi: 3032, // Hallingdal
  nibbi: 3032, // Hallingdal
  raskarfjellet: 3032, // Hallingdal
  skogshorn: 3032, // Hallingdal
  finnbufjellet: 3031, // Voss
  storehorn: 3032, // Hallingdal
  storanosi: 3031, // Voss
  lonahorgi: 3031, // Voss
  vatnaknausen: 3031, // Voss
  horndalsnuten: 3031, // Voss
  folarskardnuten: 3032, // Hallingdal
  prestholtskarvet: 3032, // Hallingdal
  gyranfisen: 3041, // Buskerud sør
  oksen: 3031, // Voss
  ustetind: 3032, // Hallingdal
  skrott: 3031, // Voss
  sata: 3031, // Voss
  gullfjellstoppen: 3033, // Hordalandskysten
  tveitakvitingen: 3031, // Voss
  grafjell: 3041, // Buskerud sør
  vesoldo: 3031, // Voss
  ranten: 3041, // Buskerud sør
  hogevarde: 3041, // Buskerud sør
  gygrastolen: 3034, // Hardanger
  mellomkollen: 3045, // Oslo
  juklavasstinden: 3034, // Hardanger
  melderskin: 3034, // Hardanger
  englafjell: 3033, // Hordalandskysten
  stavsnuten: 3034, // Hardanger
  "vesle-nup": 3035, // Vest-Telemark
  gaustatoppen: 3035, // Vest-Telemark
  heddersfjell: 3035, // Vest-Telemark
  sveigen: 3034, // Hardanger
  fjetlandsnuten: 3034, // Hardanger
  "store-ble": 3039, // Telemark sør
  surloytenuten: 3039, // Telemark sør
  styggemann: 3041, // Buskerud sør
  saebyggjenuten: 3035, // Vest-Telemark
  kjerag: 3037, // Heiane
  hilleknuten: 3037, // Heiane
  grubba: 3037, // Heiane
  roseknuten: 3037, // Heiane
};
