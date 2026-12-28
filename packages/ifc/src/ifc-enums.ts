// Povolené hodnoty PredefinedType tříd nábytku a předmětů v IFC4 (IFC4 ADD2 TC1). Šablona nese hodnotu jako
// text (vlastní šablona i z IFC4.3, třeba CABLEARRANGER); co výčet nezná, zapíše se jako USERDEFINED
// a význam nese ObjectType / ElementType.
import type { ItemIfcClass } from '@bim-light/core';

const KNOWN: Readonly<Record<ItemIfcClass, string>> = {
  IfcFurniture: 'CHAIR TABLE DESK BED FILECABINET SHELF SOFA',
  IfcElectricAppliance:
    'DISHWASHER ELECTRICCOOKER FREESTANDINGELECTRICHEATER FREESTANDINGFAN FREESTANDINGWATERHEATER ' +
    'FREESTANDINGWATERCOOLER FREEZER FRIDGE_FREEZER HANDDRYER KITCHENMACHINE MICROWAVE PHOTOCOPIER ' +
    'REFRIGERATOR TUMBLEDRYER VENDINGMACHINE WASHINGMACHINE',
  IfcSpaceHeater: 'CONVECTOR RADIATOR',
  IfcCommunicationsAppliance:
    'ANTENNA COMPUTER FAX GATEWAY MODEM NETWORKAPPLIANCE NETWORKBRIDGE NETWORKHUB PRINTER REPEATER ROUTER SCANNER',
  IfcDiscreteAccessory: 'ANCHORPLATE BRACKET SHOE',
  IfcOutlet: 'AUDIOVISUALOUTLET COMMUNICATIONSOUTLET POWEROUTLET DATAOUTLET TELEPHONEOUTLET',
  IfcSanitaryTerminal:
    'BATH BIDET CISTERN SHOWER SINK SANITARYFOUNTAIN TOILETPAN URINAL WASHHANDBASIN WCSEAT',
  IfcValve:
    'AIRRELEASE ANTIVACUUM CHANGEOVER CHECK COMMISSIONING DIVERTING DRAWOFFCOCK DOUBLECHECK DOUBLEREGULATING FAUCET ' +
    'FLUSHING GASCOCK GASTAP ISOLATING MIXING PRESSUREREDUCING PRESSURERELIEF REGULATING SAFETYCUTOFF STEAMTRAP STOPCOCK',
};

export const predefinedOf = (cls: ItemIfcClass, value: string): string =>
  value === 'NOTDEFINED' || KNOWN[cls].split(' ').includes(value) ? value : 'USERDEFINED';

/** Sada společných vlastností třídy (stav, označení typu); IfcDiscreteAccessory ji v IFC4 nemá. */
export const COMMON_PSET: Readonly<Record<ItemIfcClass, string>> = {
  IfcFurniture: 'Pset_FurnitureTypeCommon',
  IfcElectricAppliance: 'Pset_ElectricApplianceTypeCommon',
  IfcSpaceHeater: 'Pset_SpaceHeaterTypeCommon',
  IfcCommunicationsAppliance: 'Pset_CommunicationsApplianceTypeCommon',
  IfcDiscreteAccessory: 'BIMlight_AccessoryCommon',
  IfcOutlet: 'Pset_OutletTypeCommon',
  IfcSanitaryTerminal: 'Pset_SanitaryTerminalTypeCommon',
  IfcValve: 'Pset_ValveTypeCommon',
};
