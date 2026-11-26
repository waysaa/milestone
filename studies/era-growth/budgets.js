// [available designs, selected designs, reference instances in a mature town]
export const eras = ['ancient', 'medieval'];
export const budgets = {
  home:      [[28,15,31],[41,19,58]],
  garden:    [[26,12,25],[30,15,48]],
  industry:  [[50,24,36],[49,20,39]],
  trade:     [[24,14,19],[39,17,35]],
  civic:     [[16,8,10],[29,10,21]],
  access:    [[20,9,22],[31,13,30]],
  transport: [[10,4,6],[22,8,12]],
  animal:    [[22,9,18],[18,7,10]],
  furniture: [[42,15,30],[50,18,44]],
  landmark:  [[20,3,3],[20,3,3]],
  resident:  [[18,8],[32,14]],
  scenery:   [[36,16],[32,14]],
};
export const groupNames = {
  home:'住宅', garden:'田地与种植', industry:'作坊与仓储', trade:'摊位与商铺',
  civic:'公共场所', access:'桥梁与通行设施', transport:'运输工具', animal:'动物',
  furniture:'器具与街具', landmark:'地标', resident:'居民', scenery:'自然景观',
  activity:'工作动作', cargo:'货物',
};

export const medievalExtension={garden:32,furniture:18,home:14,trade:12,industry:10,civic:8,access:6};
export const originalKitSizes={home:16,garden:9,industry:18,trade:15,civic:9,access:12,furniture:14};
