import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Palette, Check } from 'lucide-react';

export interface ColorScheme {
  id: string;
  name: string;
  description: string;
  gradients: string[];
  dotColors: string[]; // Solid colors for SVG dots
  roleColors: {
    read_write: string;
    read_only: string;
    no_access: string;
    unassigned: string;
  };
  roleDotColors: {
    read_write: string;
    read_only: string;
    no_access: string;
    unassigned: string;
  };
}

const COLOR_SCHEMES: ColorScheme[] = [
  {
    id: 'soft-pastels',
    name: 'Soft Pastels',
    description: 'Gentle, calming pastel gradients',
    gradients: [
      'linear-gradient(135deg, #dbeafe 0%, #bfdbfe 100%)', // Soft blue
      'linear-gradient(135deg, #d1fae5 0%, #a7f3d0 100%)', // Soft emerald
      'linear-gradient(135deg, #fef3c7 0%, #fde68a 100%)', // Soft amber
      'linear-gradient(135deg, #e9d5ff 0%, #ddd6fe 100%)', // Soft violet
      'linear-gradient(135deg, #fce7f3 0%, #fbcfe8 100%)', // Soft pink
      'linear-gradient(135deg, #e0e7ff 0%, #c7d2fe 100%)', // Soft indigo
    ],
    dotColors: [
      '#3b82f6', // Blue (depth 0)
      '#10b981', // Emerald (depth 1)
      '#f59e0b', // Amber (depth 2)
      '#8b5cf6', // Violet (depth 3)
      '#ec4899', // Pink (depth 4)
      '#6366f1', // Indigo (depth 5)
    ],
    roleColors: {
      read_write: 'linear-gradient(135deg, #a7f3d0 0%, #6ee7b7 100%)',
      read_only: 'linear-gradient(135deg, #fde68a 0%, #fcd34d 100%)',
      no_access: 'linear-gradient(135deg, #fecaca 0%, #fca5a5 100%)',
      unassigned: 'linear-gradient(135deg, #f3f4f6 0%, #e5e7eb 100%)'
    },
    roleDotColors: {
      read_write: '#10b981', // Green
      read_only: '#f59e0b', // Amber
      no_access: '#ef4444', // Red
      unassigned: '#6b7280' // Gray
    }
  },
  {
    id: 'ocean-breeze',
    name: 'Ocean Breeze',
    description: 'Cool blues and teals inspired by the ocean',
    gradients: [
      'linear-gradient(135deg, #cffafe 0%, #a5f3fc 100%)', // Cyan
      'linear-gradient(135deg, #e0f2fe 0%, #bae6fd 100%)', // Sky blue
      'linear-gradient(135deg, #dbeafe 0%, #93c5fd 100%)', // Blue
      'linear-gradient(135deg, #e0e7ff 0%, #a5b4fc 100%)', // Indigo
      'linear-gradient(135deg, #f0f9ff 0%, #c7d2fe 100%)', // Light blue
      'linear-gradient(135deg, #ecfdf5 0%, #86efac 100%)', // Mint
    ],
    dotColors: [
      '#06b6d4', // Cyan
      '#0ea5e9', // Sky blue
      '#3b82f6', // Blue
      '#6366f1', // Indigo
      '#8b5cf6', // Violet
      '#10b981', // Emerald
    ],
    roleColors: {
      read_write: 'linear-gradient(135deg, #67e8f9 0%, #06b6d4 100%)',
      read_only: 'linear-gradient(135deg, #93c5fd 0%, #3b82f6 100%)',
      no_access: 'linear-gradient(135deg, #a5b4fc 0%, #6366f1 100%)',
      unassigned: 'linear-gradient(135deg, #e0f2fe 0%, #bae6fd 100%)'
    },
    roleDotColors: {
      read_write: '#06b6d4',
      read_only: '#3b82f6',
      no_access: '#6366f1',
      unassigned: '#94a3b8'
    }
  },
  {
    id: 'sunset-warm',
    name: 'Sunset Warm',
    description: 'Warm oranges, pinks, and corals',
    gradients: [
      'linear-gradient(135deg, #fed7aa 0%, #fdba74 100%)', // Orange
      'linear-gradient(135deg, #fecaca 0%, #fca5a5 100%)', // Rose
      'linear-gradient(135deg, #fce7f3 0%, #f9a8d4 100%)', // Pink
      'linear-gradient(135deg, #fef3c7 0%, #fcd34d 100%)', // Amber
      'linear-gradient(135deg, #ffedd5 0%, #fed7aa 100%)', // Peach
      'linear-gradient(135deg, #fef2f2 0%, #fecaca 100%)', // Light red
    ],
    dotColors: [
      '#f97316', // Orange
      '#ef4444', // Red
      '#ec4899', // Pink
      '#f59e0b', // Amber
      '#fb7185', // Rose
      '#f472b6', // Fuchsia
    ],
    roleColors: {
      read_write: 'linear-gradient(135deg, #34d399 0%, #10b981 100%)',
      read_only: 'linear-gradient(135deg, #fbbf24 0%, #f59e0b 100%)',
      no_access: 'linear-gradient(135deg, #f87171 0%, #ef4444 100%)',
      unassigned: 'linear-gradient(135deg, #fed7aa 0%, #fdba74 100%)'
    },
    roleDotColors: {
      read_write: '#10b981',
      read_only: '#f59e0b',
      no_access: '#ef4444',
      unassigned: '#fb923c'
    }
  },
  {
    id: 'forest-nature',
    name: 'Forest Nature',
    description: 'Earth tones and natural greens',
    gradients: [
      'linear-gradient(135deg, #d1fae5 0%, #a7f3d0 100%)', // Emerald
      'linear-gradient(135deg, #dcfce7 0%, #bbf7d0 100%)', // Green
      'linear-gradient(135deg, #fef3c7 0%, #fde047 100%)', // Yellow
      'linear-gradient(135deg, #fed7aa 0%, #fb923c 100%)', // Orange
      'linear-gradient(135deg, #f3e8ff 0%, #ddd6fe 100%)', // Lavender
      'linear-gradient(135deg, #e0f2fe 0%, #7dd3fc 100%)', // Sky
    ],
    dotColors: [
      '#10b981', // Emerald
      '#22c55e', // Green
      '#eab308', // Yellow
      '#f97316', // Orange
      '#8b5cf6', // Violet
      '#0ea5e9', // Sky
    ],
    roleColors: {
      read_write: 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)',
      read_only: 'linear-gradient(135deg, #eab308 0%, #ca8a04 100%)',
      no_access: 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)',
      unassigned: 'linear-gradient(135deg, #d1fae5 0%, #a7f3d0 100%)'
    },
    roleDotColors: {
      read_write: '#16a34a',
      read_only: '#ca8a04',
      no_access: '#b91c1c',
      unassigned: '#10b981'
    }
  },
  {
    id: 'corporate-modern',
    name: 'Corporate Modern',
    description: 'Professional grays and blues',
    gradients: [
      'linear-gradient(135deg, #f1f5f9 0%, #e2e8f0 100%)', // Slate
      'linear-gradient(135deg, #e0e7ff 0%, #c7d2fe 100%)', // Indigo
      'linear-gradient(135deg, #dbeafe 0%, #bfdbfe 100%)', // Blue
      'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)', // Light slate
      'linear-gradient(135deg, #f9fafb 0%, #f3f4f6 100%)', // Gray
      'linear-gradient(135deg, #fafbff 0%, #e5e7eb 100%)', // Cool gray
    ],
    dotColors: [
      '#64748b', // Slate
      '#6366f1', // Indigo
      '#3b82f6', // Blue
      '#475569', // Dark slate
      '#6b7280', // Gray
      '#9ca3af', // Cool gray
    ],
    roleColors: {
      read_write: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
      read_only: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
      no_access: 'linear-gradient(135deg, #6b7280 0%, #4b5563 100%)',
      unassigned: 'linear-gradient(135deg, #f1f5f9 0%, #e2e8f0 100%)'
    },
    roleDotColors: {
      read_write: '#059669',
      read_only: '#2563eb',
      no_access: '#4b5563',
      unassigned: '#64748b'
    }
  },
  {
    id: 'neon-cyber',
    name: 'Neon Cyber',
    description: 'Vibrant neons and electric colors',
    gradients: [
      'linear-gradient(135deg, #a78bfa 0%, #8b5cf6 100%)', // Purple
      'linear-gradient(135deg, #34d399 0%, #10b981 100%)', // Emerald
      'linear-gradient(135deg, #60a5fa 0%, #3b82f6 100%)', // Blue
      'linear-gradient(135deg, #f472b6 0%, #ec4899 100%)', // Pink
      'linear-gradient(135deg, #fbbf24 0%, #f59e0b 100%)', // Amber
      'linear-gradient(135deg, #06b6d4 0%, #0891b2 100%)', // Cyan
    ],
    dotColors: [
      '#8b5cf6', // Purple
      '#10b981', // Emerald
      '#3b82f6', // Blue
      '#ec4899', // Pink
      '#f59e0b', // Amber
      '#06b6d4', // Cyan
    ],
    roleColors: {
      read_write: 'linear-gradient(135deg, #00ff88 0%, #00cc6a 100%)',
      read_only: 'linear-gradient(135deg, #00d4ff 0%, #0099cc 100%)',
      no_access: 'linear-gradient(135deg, #ff0080 0%, #cc0066 100%)',
      unassigned: 'linear-gradient(135deg, #a78bfa 0%, #8b5cf6 100%)'
    },
    roleDotColors: {
      read_write: '#00cc6a',
      read_only: '#0099cc',
      no_access: '#cc0066',
      unassigned: '#8b5cf6'
    }
  }
];

interface ColorSchemeSelectorProps {
  isVisible: boolean;
  onClose: () => void;
  currentScheme: string;
  onSchemeChange: (scheme: ColorScheme) => void;
}

export function ColorSchemeSelector({
  isVisible,
  onClose,
  currentScheme,
  onSchemeChange
}: ColorSchemeSelectorProps) {
  const [selectedScheme, setSelectedScheme] = useState<string>(currentScheme);

  if (!isVisible) return null;

  const handleSchemeSelect = (scheme: ColorScheme) => {
    setSelectedScheme(scheme.id);
    onSchemeChange(scheme);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <Card className="w-full max-w-4xl max-h-[80vh] overflow-hidden">
        <CardHeader className="flex flex-row items-center justify-between">
          <div className="flex items-center gap-2">
            <Palette className="w-5 h-5" />
            <CardTitle>Choose Color Scheme</CardTitle>
          </div>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </CardHeader>
        
        <CardContent className="overflow-y-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {COLOR_SCHEMES.map((scheme) => (
              <div
                key={scheme.id}
                className={`
                  relative p-4 rounded-lg border-2 cursor-pointer transition-all duration-200
                  ${selectedScheme === scheme.id 
                    ? 'border-blue-500 bg-blue-50' 
                    : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                  }
                `}
                onClick={() => handleSchemeSelect(scheme)}
              >
                {selectedScheme === scheme.id && (
                  <div className="absolute top-2 right-2">
                    <Check className="w-5 h-5 text-blue-600" />
                  </div>
                )}
                
                <h3 className="font-semibold text-lg mb-2">{scheme.name}</h3>
                <p className="text-sm text-gray-600 mb-3">{scheme.description}</p>
                
                {/* Layer Colors Preview */}
                <div className="mb-3">
                  <p className="text-xs font-medium text-gray-700 mb-2">Layer Colors:</p>
                  <div className="flex gap-1 flex-wrap">
                    {scheme.gradients.map((gradient, index) => (
                      <div
                        key={index}
                        className="w-8 h-8 rounded-md border border-white/50"
                        style={{ background: gradient }}
                        title={`Layer ${index + 1}`}
                      />
                    ))}
                  </div>
                </div>
                
                {/* Role Colors Preview */}
                <div>
                  <p className="text-xs font-medium text-gray-700 mb-2">Role Colors:</p>
                  <div className="grid grid-cols-2 gap-1">
                    <div className="flex items-center gap-1">
                      <div
                        className="w-4 h-4 rounded border border-white/50"
                        style={{ background: scheme.roleColors.read_write }}
                      />
                      <span className="text-xs">Read/Write</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <div
                        className="w-4 h-4 rounded border border-white/50"
                        style={{ background: scheme.roleColors.read_only }}
                      />
                      <span className="text-xs">Read Only</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <div
                        className="w-4 h-4 rounded border border-white/50"
                        style={{ background: scheme.roleColors.no_access }}
                      />
                      <span className="text-xs">No Access</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <div
                        className="w-4 h-4 rounded border border-white/50"
                        style={{ background: scheme.roleColors.unassigned }}
                      />
                      <span className="text-xs">Unassigned</span>
                    </div>
                  </div>
                </div>
                
                {selectedScheme === scheme.id && (
                  <Badge className="mt-2 bg-blue-100 text-blue-800">
                    Currently Selected
                  </Badge>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// Export the color schemes for use in other components
export { COLOR_SCHEMES };