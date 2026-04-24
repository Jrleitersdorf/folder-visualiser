import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Settings, X, Palette, Layout, Trash2, Download, RotateCcw, Zap, Sun, Moon, Monitor, Eye, Contrast } from 'lucide-react';
import { ColorScheme, COLOR_SCHEMES } from './color-scheme-selector';
import { useTheme } from '@/contexts/theme-context';

interface SettingsPanelProps {
  isVisible: boolean;
  onClose: () => void;
  layoutType: 'vertical' | 'radial';
  onLayoutChange: (layout: 'vertical' | 'radial') => void;
  currentColorScheme: ColorScheme;
  onColorSchemeChange: (scheme: ColorScheme) => void;
  onClearAll: () => void;
  onApplyAutoLayout: () => void;
  onExportExcel: () => void;
  foldersCount: number;
}

export function SettingsPanel({
  isVisible,
  onClose,
  layoutType,
  onLayoutChange,
  currentColorScheme,
  onColorSchemeChange,
  onClearAll,
  onApplyAutoLayout,
  onExportExcel,
  foldersCount
}: SettingsPanelProps) {
  const [selectedScheme, setSelectedScheme] = useState<string>(currentColorScheme.id);
  const [currentTheme, setCurrentTheme] = useState<string>('light');

  const handleSchemeSelect = (scheme: ColorScheme) => {
    setSelectedScheme(scheme.id);
    onColorSchemeChange(scheme);
  };

  const handleThemeChange = (newTheme: string) => {
    setCurrentTheme(newTheme);
    // Apply theme directly to document
    const root = document.documentElement;
    root.classList.remove('light', 'dark', 'midnight', 'high-contrast', 'dark-blue');
    
    let appliedTheme = newTheme;
    if (newTheme === 'system') {
      appliedTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'midnight' : 'light';
    }
    
    root.classList.add(appliedTheme);
    localStorage.setItem('folder-visualizer-theme', newTheme);
  };

  const getThemeIcon = (themeMode: 'light' | 'dark' | 'midnight' | 'high-contrast' | 'dark-blue' | 'system') => {
    switch (themeMode) {
      case 'light': return <Sun className="w-4 h-4" />;
      case 'dark': return <Moon className="w-4 h-4" />;
      case 'midnight': return <Eye className="w-4 h-4" />;
      case 'high-contrast': return <Contrast className="w-4 h-4" />;
      case 'dark-blue': return <Monitor className="w-4 h-4" />;
      case 'system': return <Monitor className="w-4 h-4" />;
    }
  };

  if (!isVisible) return null;

  return (
    <div className="fixed top-0 right-0 h-full w-80 border-l shadow-xl z-50 overflow-y-auto" style={{ backgroundColor: 'var(--panel-background)', borderColor: 'var(--border)' }}>
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b" style={{ backgroundColor: 'var(--secondary)', borderColor: 'var(--border)' }}>
        <div className="flex items-center gap-2">
          <Settings className="w-5 h-5" />
          <h2 className="text-lg font-semibold">Settings</h2>
        </div>
        <Button variant="ghost" size="sm" onClick={onClose}>
          <X className="w-4 h-4" />
        </Button>
      </div>

      <div className="p-4 space-y-6">
        {/* Layout Settings */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm flex items-center gap-2">
              <Layout className="w-4 h-4" />
              Layout Options
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="text-sm font-medium text-foreground mb-2 block">Tree Layout:</label>
              <div className="flex border border-border rounded-lg overflow-hidden">
                <button
                  onClick={() => onLayoutChange('radial')}
                  className={`flex-1 px-3 py-2 text-sm font-medium transition-colors ${
                    layoutType === 'radial' 
                      ? 'bg-primary text-primary-foreground' 
                      : 'bg-background text-foreground hover:bg-muted'
                  }`}
                >
                  Radial Layout
                </button>
                <button
                  onClick={() => onLayoutChange('vertical')}
                  className={`flex-1 px-3 py-2 text-sm font-medium transition-colors border-l border-border ${
                    layoutType === 'vertical' 
                      ? 'bg-primary text-primary-foreground' 
                      : 'bg-background text-foreground hover:bg-muted'
                  }`}
                >
                  Vertical Layout
                </button>
              </div>
            </div>
            
            {/* Auto layout button removed - using unified layout button in main toolbar */}
          </CardContent>
        </Card>

        {/* Theme Settings */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm flex items-center gap-2">
              <Sun className="w-4 h-4" />
              Appearance
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="text-sm font-medium text-foreground mb-3 block">App Theme:</label>
              <div className="grid grid-cols-2 gap-2">
                {([
                  { id: 'light', name: 'Light', desc: 'Clean and bright' },
                  { id: 'midnight', name: 'Midnight', desc: 'Soft dark gray' },
                  { id: 'dark', name: 'Dark', desc: 'Classic dark' },
                  { id: 'dark-blue', name: 'Dark Blue', desc: 'Deep blue tones' },
                  { id: 'high-contrast', name: 'High Contrast', desc: 'Maximum visibility' },
                  { id: 'system', name: 'System', desc: 'Follow device' }
                ] as const).map((themeOption) => (
                  <button
                    key={themeOption.id}
                    onClick={() => handleThemeChange(themeOption.id)}
                    className={`p-3 rounded-lg border transition-all duration-200 text-left ${
                      currentTheme === themeOption.id 
                        ? 'border-primary bg-primary/10 dark:bg-primary/20' 
                        : 'border-border hover:border-border/60 hover:bg-muted/50'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      {getThemeIcon(themeOption.id)}
                      <span className="text-sm font-medium text-foreground">{themeOption.name}</span>
                    </div>
                    <p className="text-xs text-muted-foreground">{themeOption.desc}</p>
                  </button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Color Scheme Settings */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm flex items-center gap-2">
              <Palette className="w-4 h-4" />
              Color Themes
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {COLOR_SCHEMES.map((scheme) => (
              <div
                key={scheme.id}
                className={`
                  p-3 rounded-lg border cursor-pointer transition-all duration-200
                  ${selectedScheme === scheme.id 
                    ? 'border-primary bg-primary/10 dark:bg-primary/20' 
                    : 'border-border hover:border-border/60 hover:bg-muted/50'
                  }
                `}
                onClick={() => handleSchemeSelect(scheme)}
              >
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-medium text-sm text-foreground">{scheme.name}</h3>
                  {selectedScheme === scheme.id && (
                    <Badge className="text-xs">
                      Active
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-muted-foreground mb-2">{scheme.description}</p>
                
                {/* Color Preview */}
                <div className="flex gap-1">
                  {scheme.gradients.slice(0, 4).map((gradient, index) => (
                    <div
                      key={index}
                      className="w-6 h-6 rounded border border-white/50"
                      style={{ background: gradient }}
                    />
                  ))}
                  {scheme.gradients.length > 4 && (
                    <div className="w-6 h-6 rounded border border-border bg-muted flex items-center justify-center">
                      <span className="text-xs text-muted-foreground">+{scheme.gradients.length - 4}</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Data Management */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm flex items-center gap-2">
              <Zap className="w-4 h-4" />
              Data Management
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button
              onClick={onExportExcel}
              variant="outline"
              className="w-full flex items-center gap-2"
              disabled={foldersCount === 0}
            >
              <Download className="w-4 h-4" />
              Export to Excel
            </Button>
            
            <Separator />
            
            <div className="space-y-2">
              <Button
                onClick={onClearAll}
                variant="destructive"
                className="w-full flex items-center gap-2"
                disabled={foldersCount === 0}
              >
                <Trash2 className="w-4 h-4" />
                Clear All Folders
              </Button>
              <p className="text-xs text-gray-500">
                This will remove all folders and connections from the current project
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Statistics */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Project Statistics</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600">Total Folders:</span>
                <span className="font-medium">{foldersCount}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Layout Type:</span>
                <span className="font-medium capitalize">{layoutType}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Color Scheme:</span>
                <span className="font-medium">{currentColorScheme.name}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}