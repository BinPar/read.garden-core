import type { CommonConfig, Config, Options } from '@/@types/config';
import isTouchDevice from '@/tools/isTouchDevice';
import {
  defaultCommonConfig,
  defaultFixedConfig,
  defaultFlowConfig,
} from '@/utils/defaults';

let config: Config | undefined;

export const init = (initialOptions: Options) => {
  const { direction } = initialOptions.options;
  const touch = initialOptions.options.touch ?? isTouchDevice();

  const common: Omit<CommonConfig, 'layout'> = {
    touch,
    direction,
    eventHandler: initialOptions.eventHandler,
    slug: initialOptions.slug,
    productSlug: initialOptions.productSlug,
    lang: initialOptions.lang,
    cssHref: initialOptions.cssHref,
    selectionHighlightColor:
      initialOptions.options.selectionHighlightColor ??
      defaultCommonConfig.selectionHighlightColor,
    padding: {
      ...defaultCommonConfig.padding,
      ...initialOptions.options.padding,
    },
    readModeMargin: {
      ...defaultCommonConfig.readModeMargin,
      ...initialOptions.options.readModeMargin,
    },
    uiModeScale:
      initialOptions.options.uiModeScale ?? defaultCommonConfig.uiModeScale,
    uiModeTop:
      initialOptions.options.uiModeTop ?? defaultCommonConfig.uiModeTop,
    uiModeLeft:
      initialOptions.options.uiModeLeft ?? defaultCommonConfig.uiModeLeft,
    baseUrl: initialOptions.baseUrl,
    localBaseUrl: initialOptions.localBaseUrl,
    signedQuery: initialOptions.signedQuery,
    customRouteForImages: initialOptions.customRouteForImages,
    jsonData: initialOptions.jsonData,
    selectionMenuOptions: initialOptions.options.selectionMenuOptions,
    initAnimationsEnabled:
      initialOptions.options.initAnimationsEnabled === false ? false : true,
    hideSnapText: initialOptions.options.hideSnapText ?? false,
    contentGapSize:
      initialOptions.options.contentGapSize ??
      defaultCommonConfig.contentGapSize,
    brightness: initialOptions.options.brightness ?? 1,
    maxBrightness: 1.5,
    minBrightness: 0.5,
    brightnessStep: 0.1,
    fitHeightInLandscape: initialOptions.options.fitHeightInLandscape ?? false,
    showArrowNavigation: initialOptions.options.showArrowNavigation ?? false,
  };

  if (initialOptions.layout === 'flow') {
    if (!initialOptions.options.fontFamily) {
      console.error('Missing font-family in options (required for flow)');
    }
    config = {
      layout: 'flow',
      ...common,

      maxColumns:
        initialOptions.options.maxColumns ?? defaultFlowConfig.maxColumns,
      maxCharsPerColumn:
        initialOptions.options.maxCharsPerColumn ??
        defaultFlowConfig.maxCharsPerColumn,
      minCharsPerColumn:
        initialOptions.options.minCharsPerColumn ??
        defaultFlowConfig.minCharsPerColumn,
      columnGap:
        initialOptions.options.columnGap ?? defaultFlowConfig.columnGap,
      minColumnGap:
        initialOptions.options.minColumnGap ?? defaultFlowConfig.minColumnGap,
      pageLabelsTransformY:
        initialOptions.options.pageLabelsTransformY ??
        defaultFlowConfig.pageLabelsTransformY,

      fontSize: initialOptions.options.fontSize ?? defaultFlowConfig.fontSize,
      fontSizeStep:
        initialOptions.options.fontSizeStep ?? defaultFlowConfig.fontSizeStep,
      minFontSize:
        initialOptions.options.minFontSize ?? defaultFlowConfig.minFontSize,
      maxFontSize:
        initialOptions.options.maxFontSize ?? defaultFlowConfig.maxFontSize,
      fontFamily:
        initialOptions.options.fontFamily ?? defaultFlowConfig.fontFamily,
      fontFamilies:
        initialOptions.options.fontFamilies ?? defaultFlowConfig.fontFamilies,
      lineHeight:
        initialOptions.options.lineHeight ?? defaultFlowConfig.lineHeight,
      autoPageLayout:
        initialOptions.autoPageLayout ?? defaultCommonConfig.autoPageLayout,
      textAlign:
        initialOptions.options.textAlign !== undefined
          ? initialOptions.options.textAlign
          : defaultFlowConfig.textAlign,
    };
  }

  if (initialOptions.layout === 'fixed') {
    config = {
      layout: 'fixed',
      ...common,
      paginated:
        initialOptions.options.paginated ?? defaultFixedConfig.paginated,
      gapMode: initialOptions.options.gapMode ?? defaultFixedConfig.gapMode,
      gapSize: initialOptions.options.gapSize ?? defaultFixedConfig.gapSize,
      maximumZoomValue:
        initialOptions.options.maximumZoomValue ??
        defaultFixedConfig.maximumZoomValue,
      minimumZoomValue:
        initialOptions.options.minimumZoomValue ??
        defaultFixedConfig.minimumZoomValue,
      zoom: initialOptions.options.zoom ?? defaultFixedConfig.zoom,
      fitMode: initialOptions.options.fitMode ?? defaultFixedConfig.fitMode,
      navigationBarHeight:
        initialOptions.options.navigationBarHeight ??
        defaultFixedConfig.navigationBarHeight,
    };
  }
};

export const getConfig = (): Config => {
  if (!config) {
    throw new Error('Config is not initialized');
  }
  return config;
};

export const updateConfig = (newConfig: Partial<Config>) => {
  if (!config) {
    throw new Error('Config is not initialized');
  }
  const keys = Array.from(Object.keys(newConfig));
  for (let i = 0, l = keys.length; i < l; i++) {
    const key = keys[i];
    if (key) {
      const configKey = key as keyof Config;
      const newValue = newConfig[configKey];
      if (newValue !== config[configKey]) {
        (config as Record<keyof Config, unknown>)[configKey] = newValue;
      }
    }
  }
};
