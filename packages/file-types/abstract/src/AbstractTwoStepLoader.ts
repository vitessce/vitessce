import type { LoaderParams } from '@vitessce/types';
import AbstractLoader from './AbstractLoader.js';


export default class AbstractTwoStepLoader<DataSourceType> extends AbstractLoader {
  dataSource: DataSourceType;

  constructor(dataSource: DataSourceType, params: LoaderParams) {
    super(params);
    this.dataSource = dataSource;
  }
}
