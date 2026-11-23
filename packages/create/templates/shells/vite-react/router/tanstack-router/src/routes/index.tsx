import { createFileRoute } from '@tanstack/react-router';

import { NAME } from '@config/linteljs';

import { HomePage } from '@pages/home/HomePage';

import type { FC } from 'react';

const Home: FC = () => {
  return <HomePage name={NAME} />;
};

export const Route = createFileRoute('/')({ component: Home });
