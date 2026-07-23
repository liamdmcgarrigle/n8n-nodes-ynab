import {
	IAuthenticateGeneric,
	ICredentialTestRequest,
	ICredentialType,
	Icon,
	INodeProperties,
} from 'n8n-workflow';

export class YnabApi implements ICredentialType {
	name = 'ynabApi';
	documentationUrl = 'https://github.com/liamdmcgarrigle/n8n-nodes-ynab?tab=readme-ov-file#credentials';
	displayName = 'YNAB API';
	icon: Icon = 'file:../nodes/Ynab/ynabLogo.svg';

	genericAuth = true;

	properties: INodeProperties[] = [
		{
			displayName: 'Token',
			name: 'value',
			type: 'string',
			typeOptions: {
				password: true,
			},
			default: '',
		},
		{
			displayName: 'Budget Id',
			name: 'budgetId',
			type: 'string',
			description: 'Found in the URL when the budget is open in YNAB (the ID between /budgets/ and /budget)',
		  default: '',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				'Authorization': '=Bearer {{$credentials.value}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: 'https://api.ynab.com/v1',
			url: '=/budgets/{{$credentials.budgetId}}',
		},
	};

}
