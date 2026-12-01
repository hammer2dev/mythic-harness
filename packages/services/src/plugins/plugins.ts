import type {
  PluginScope,
  PluginsOverviewResult,
  ZCodePluginsMarketplaceMutationResult,
} from "@zcode/shared";
import { ServiceChannels } from "@zcode/shared";
import { createServiceDescriptor } from "../descriptors.js";

export interface IPluginsService {
  getOverview(params: {
    workspacePath: string;
  }): Promise<PluginsOverviewResult>;
  addMarketplace(params: {
    workspacePath: string;
    source: string;
  }): Promise<void>;
  removeMarketplace(params: {
    workspacePath: string;
    marketplace: string;
  }): Promise<void>;
  updateMarketplace(params: {
    workspacePath: string;
    marketplace?: string;
  }): Promise<ZCodePluginsMarketplaceMutationResult | void>;
  installPlugin(params: {
    workspacePath: string;
    pluginName: string;
    marketplace: string;
    scope?: PluginScope;
  }): Promise<void>;
  uninstallPlugin(params: {
    workspacePath: string;
    pluginName: string;
    marketplace: string;
    scope?: PluginScope;
  }): Promise<void>;
  setPluginEnabled(params: {
    workspacePath: string;
    pluginName: string;
    marketplace: string;
    scope?: PluginScope;
    nativeScope?: "user" | "project" | "local";
    enabled: boolean;
  }): Promise<void>;
}

export const IPluginsService = createServiceDescriptor<IPluginsService>(ServiceChannels.Plugins);
