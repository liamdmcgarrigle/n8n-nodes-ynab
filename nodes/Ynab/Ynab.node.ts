import type { INodeTypeBaseDescription, IVersionedNodeType } from 'n8n-workflow';
import { VersionedNodeType } from 'n8n-workflow';

import { YnabV1 } from './v1/YnabV1.node';

export class Ynab extends VersionedNodeType {
	constructor() {
		const baseDescription: INodeTypeBaseDescription = {
			displayName: 'YNAB',
			name: 'ynab',
			icon: 'file:ynabLogo.svg',
			group: ['Finance & Accounting'],
			subtitle: '={{ $parameter["operation"] }}',
			description: 'Node for automating YNAB budget',
			defaultVersion: 1, // becomes 2 in Task 4
		};

		const nodeVersions: IVersionedNodeType['nodeVersions'] = {
			1: new YnabV1(baseDescription),
		};

		super(nodeVersions, baseDescription);
	}
}
