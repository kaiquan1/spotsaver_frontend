export const processCategories = (categories: string[]): string[] => {
  const genericCategories = ['Point Of Interest', 'Food', 'Establishment'];

  // First check if we have any specific restaurant types
  const hasSpecificRestaurants = categories.some(cat => 
    cat !== 'restaurant' && cat.includes('_restaurant')
  );

  // Transform and filter in one pass
  const processedCategories = categories
    .map((cat: string) => {
      // First convert to proper case format
      const formattedCat = cat.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
      
      // If it's a compound category (e.g., "Italian Restaurant"), remove "Restaurant"
      if (formattedCat !== 'Restaurant' && formattedCat.endsWith(' Restaurant')) {
        return formattedCat.replace(' Restaurant', '');
      }
      
      return formattedCat;
    })
    .filter(c => !genericCategories.includes(c));

  // If we have specific restaurant types, remove the generic "Restaurant" category
  if (hasSpecificRestaurants) {
    return processedCategories.filter(cat => cat !== 'Restaurant');
  }

  return processedCategories;
};
