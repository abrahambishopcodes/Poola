import { Module } from '@nestjs/common';
import { PersonMergeService } from './person-merge.service.js';

@Module({ providers: [PersonMergeService], exports: [PersonMergeService] })
export class PeopleModule {}
