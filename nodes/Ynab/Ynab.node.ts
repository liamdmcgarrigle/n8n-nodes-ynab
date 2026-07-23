import type { INodeTypeBaseDescription, IVersionedNodeType } from 'n8n-workflow';
import { VersionedNodeType } from 'n8n-workflow';

import { YnabV1 } from './v1/YnabV1.node';
import { YnabV2 } from './v2/YnabV2.node';

export class Ynab extends VersionedNodeType {
	constructor() {
		const baseDescription: INodeTypeBaseDescription = {
			displayName: 'YNAB',
			name: 'ynab',
			icon: 'file:ynabLogo.svg',
			group: ['Finance & Accounting'],
			subtitle: '={{ $parameter["operation"] }}',
			description: 'Node for automating YNAB budget',
			defaultVersion: 2,
		};

		const nodeVersions: IVersionedNodeType['nodeVersions'] = {
			1: new YnabV1(baseDescription),
			2: new YnabV2(baseDescription),
		};

		super(nodeVersions, baseDescription);
	}
}
