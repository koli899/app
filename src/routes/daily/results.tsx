import {createFileRoute} from '@tanstack/react-router';
import DailyResults from '../../pages/DailyResults';

export const Route=createFileRoute('/daily/results')({
 component:DailyResults,
});
