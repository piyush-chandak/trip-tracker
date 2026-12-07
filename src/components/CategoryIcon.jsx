import React from 'react';
import {
  BedDouble,
  Fuel,
  MoreHorizontal,
  Receipt,
  Route,
  SquareParking,
  Utensils,
  Wrench
} from 'lucide-react';

export default function CategoryIcon({ category, size = 12 }) {
  switch (category) {
    case 'Fuel':
      return <Fuel size={size} />;
    case 'Toll':
      return <Route size={size} />;
    case 'Food':
      return <Utensils size={size} />;
    case 'Stay':
      return <BedDouble size={size} />;
    case 'Parking':
      return <SquareParking size={size} />;
    case 'Repair':
      return <Wrench size={size} />;
    case 'Other':
      return <MoreHorizontal size={size} />;
    default:
      return <Receipt size={size} />;
  }
}
