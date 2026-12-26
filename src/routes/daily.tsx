import {createFileRoute} from '@tanstack/react-router';
import Daily from '../pages/Daily';

export const Route=createFileRoute('/daily')({
 component:Daily,
});
